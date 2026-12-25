"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { db } from "@/lib/db";
import { createSession, destroySession, requireUser, requireSuperAdmin } from "@/lib/auth";
import { createOrder } from "@/lib/orders";
import { bookParcel, syncParcel, COURIERS } from "@/lib/couriers";
import { notifyOrder } from "@/lib/sms";
import { storePackage } from "@/lib/plans";
import { getPlatform } from "@/lib/platform";
import { trackPurchase } from "@/lib/tracking";

const back = (path, key, msg) => redirect(`${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(msg)}`);
// Only same-site paths, so a crafted form cannot redirect to another website
const safePath = (p) => (typeof p === "string" && p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/\\") ? p : "/orders");
const METHODS = ["BKASH", "NAGAD"];

// Logged-in seller whose company is not suspended
async function activeUser() {
  const u = await requireUser();
  if (!u.store.active) back("/dashboard", "err", "অ্যাকাউন্ট বন্ধ আছে");
  return u;
}

// Simple in-memory login throttle: 8 wrong passwords per email in 15 minutes
const failed = new Map();
const WINDOW = 15 * 60 * 1000;
function tooManyAttempts(email) {
  const f = failed.get(email);
  return !!(f && f.count >= 8 && Date.now() - f.first < WINDOW);
}
function recordFail(email) {
  const f = failed.get(email);
  if (!f || Date.now() - f.first > WINDOW) failed.set(email, { count: 1, first: Date.now() });
  else f.count++;
}
const newApiKey = () => "ef_" + crypto.randomBytes(20).toString("hex");

/* ---------- auth ---------- */
export async function signup(fd) {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  const name = String(fd.get("name") || "").trim();
  const storeName = String(fd.get("storeName") || "").trim();
  if (!(await getPlatform()).allowSignup) back("/signup", "err", "নতুন সাইনআপ বন্ধ আছে। অ্যাকাউন্টের জন্য অ্যাডমিনের সাথে যোগাযোগ করুন।");
  if (!email || password.length < 6 || !name || !storeName) back("/signup", "err", "সব ঘর পূরণ করুন (পাসওয়ার্ড কমপক্ষে ৬ অক্ষর)");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) back("/signup", "err", "সঠিক ইমেইল দিন");
  if (await db.user.findUnique({ where: { email } })) back("/signup", "err", "এই ইমেইলে আগেই অ্যাকাউন্ট আছে");
  const store = await db.store.create({ data: { name: storeName, phone: String(fd.get("phone") || ""), apiKey: newApiKey() } });
  const user = await db.user.create({
    data: {
      email, name, storeId: store.id, passwordHash: await bcrypt.hash(password, 10),
      isSuperAdmin: email === String(process.env.SUPER_ADMIN_EMAIL || "").toLowerCase(),
    },
  });
  await createSession(user.id);
  redirect("/dashboard");
}

export async function login(fd) {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  if (tooManyAttempts(email)) back("/login", "err", "অনেকবার ভুল পাসওয়ার্ড দেওয়া হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।");
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(String(fd.get("password") || ""), user.passwordHash))) {
    recordFail(email);
    back("/login", "err", "ইমেইল বা পাসওয়ার্ড ভুল");
  }
  failed.delete(email);
  await createSession(user.id);
  redirect(user.isSuperAdmin ? "/admin" : "/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

/* ---------- orders ---------- */
async function ownOrder(id) {
  const u = await activeUser();
  const o = await db.order.findFirst({ where: { id, storeId: u.storeId } });
  if (!o) redirect("/orders");
  return { u, o, store: u.store };
}

export async function createOrderAction(fd) {
  const u = await activeUser();
  let order;
  try {
    order = await createOrder(u.store, Object.fromEntries(fd), "MANUAL");
  } catch (e) {
    back("/orders/new", "err", e.message);
  }
  redirect(`/orders/${order.id}`);
}

const ALLOWED = ["PENDING", "HOLD", "CONFIRMED", "CANCELLED", "DELIVERED", "RETURNED"];
export async function setStatus(fd) {
  const { o, store } = await ownOrder(String(fd.get("id")));
  const status = String(fd.get("status"));
  if (!ALLOWED.includes(status)) return;
  const updated = await db.order.update({ where: { id: o.id }, data: { status } });
  if (status === "CONFIRMED" && o.status !== "CONFIRMED") {
    await notifyOrder(store, updated, "confirmed");
    trackPurchase(store, updated, "CONFIRMED");
  }
  revalidatePath(`/orders/${o.id}`);
}

export async function sendToCourier(fd) {
  const { o, store } = await ownOrder(String(fd.get("id")));
  let errMsg = null;
  try {
    const updated = await bookParcel(store, o, String(fd.get("courier") || "") || undefined);
    await notifyOrder(store, updated, "shipped");
  } catch (e) { errMsg = e.message; }
  if (errMsg) back(`/orders/${o.id}`, "err", "কুরিয়ার বুকিং ব্যর্থ: " + errMsg);
  back(`/orders/${o.id}`, "ok", "কুরিয়ারে পাঠানো হয়েছে");
}

export async function syncOrder(fd) {
  const { o, store } = await ownOrder(String(fd.get("id")));
  let errMsg = null;
  try { await syncParcel(store, o); } catch (e) { errMsg = e.message; }
  if (errMsg) back(`/orders/${o.id}`, "err", "স্ট্যাটাস আপডেট ব্যর্থ: " + errMsg);
  revalidatePath(`/orders/${o.id}`);
}

export async function bulkAction(fd) {
  const u = await activeUser();
  const ids = fd.getAll("ids").map(String);
  const action = String(fd.get("action"));
  const ret = safePath(String(fd.get("return") || "/orders"));
  if (!ids.length) back(ret, "err", "কোনো অর্ডার সিলেক্ট করা হয়নি");
  const orders = await db.order.findMany({ where: { id: { in: ids }, storeId: u.storeId } });
  let ok = 0, fail = 0;
  for (const o of orders) {
    try {
      if (action === "confirm" && ["PENDING", "HOLD"].includes(o.status)) {
        const up = await db.order.update({ where: { id: o.id }, data: { status: "CONFIRMED" } });
        await notifyOrder(u.store, up, "confirmed"); trackPurchase(u.store, up, "CONFIRMED"); ok++;
      } else if (action === "cancel" && !["SHIPPED", "DELIVERED"].includes(o.status)) {
        await db.order.update({ where: { id: o.id }, data: { status: "CANCELLED" } }); ok++;
      } else if (action === "courier" && o.status === "CONFIRMED" && !o.consignmentId) {
        const up = await bookParcel(u.store, o); await notifyOrder(u.store, up, "shipped"); ok++;
      } else if (action === "sync" && o.consignmentId) {
        await syncParcel(u.store, o); ok++;
      } else fail++;
    } catch { fail++; }
  }
  back(ret, "ok", `${ok}টি সফল${fail ? `, ${fail}টি বাদ/ব্যর্থ` : ""}`);
}

/* ---------- settings ---------- */
const TEXT_FIELDS = ["name", "phone", "defaultCourier", "steadfastKey", "steadfastSecret", "pathaoClientId", "pathaoClientSecret",
  "pathaoUsername", "pathaoPassword", "pathaoStoreId", "redxToken", "redxAreaId", "redxAreaName",
  "tplPlaced", "tplConfirmed", "tplShipped"];
const BOOL_FIELDS = ["smsOnPlaced", "smsOnConfirmed", "smsOnShipped", "autoHoldRisky"];

export async function saveSettings(fd) {
  const u = await requireUser();
  if (u.role !== "OWNER") back("/settings", "err", "শুধু মালিক সেটিংস বদলাতে পারবেন");
  const section = String(fd.get("section"));
  const data = {};
  for (const k of TEXT_FIELDS) if (fd.has(k)) data[k] = String(fd.get(k)).trim() || null;
  if (data.defaultCourier !== undefined && !COURIERS[data.defaultCourier]) data.defaultCourier = "TEST";
  // Templates cannot be empty (the database column is required)
  for (const k of ["tplPlaced", "tplConfirmed", "tplShipped"]) if (data[k] === null) delete data[k];
  if (section === "sms" || section === "fraud") for (const k of BOOL_FIELDS) if (fd.has("_" + k)) data[k] = fd.get(k) === "on";
  if (data.name === null) delete data.name;
  if (data.pathaoClientId !== undefined) { data.pathaoToken = null; data.pathaoTokenExp = null; }
  await db.store.update({ where: { id: u.storeId }, data });
  back("/settings", "ok", "সেভ হয়েছে");
}

export async function rotateApiKey() {
  const u = await requireUser();
  if (u.role !== "OWNER") back("/settings", "err", "শুধু মালিক API key বদলাতে পারবেন");
  await db.store.update({ where: { id: u.storeId }, data: { apiKey: newApiKey() } });
  back("/settings", "ok", "নতুন API key তৈরি হয়েছে");
}

export async function addStaff(fd) {
  const u = await requireUser();
  if (u.role !== "OWNER") back("/settings", "err", "শুধু মালিক স্টাফ যোগ করতে পারবেন");
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  const limit = (await storePackage(u.store)).staffLimit;
  const count = await db.user.count({ where: { storeId: u.storeId } });
  if (count >= limit) back("/settings", "err", `আপনার প্ল্যানে সর্বোচ্চ ${limit} জন ইউজার`);
  if (!email || !email.includes("@") || password.length < 6) back("/settings", "err", "ইমেইল ও কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন");
  if (await db.user.findUnique({ where: { email } })) back("/settings", "err", "এই ইমেইলে আগেই অ্যাকাউন্ট আছে");
  await db.user.create({ data: { email, name: String(fd.get("name") || email), role: "STAFF", storeId: u.storeId, passwordHash: await bcrypt.hash(password, 10) } });
  back("/settings", "ok", "স্টাফ যোগ হয়েছে");
}

/* ---------- billing (seller) ---------- */
export async function requestPayment(fd) {
  const u = await requireUser();
  const pkg = await db.package.findFirst({ where: { id: String(fd.get("packageId")), active: true } });
  const trxId = String(fd.get("trxId") || "").trim().slice(0, 64);
  const method = String(fd.get("method") || "BKASH");
  if (!pkg || pkg.price <= 0 || !trxId || !METHODS.includes(method)) back("/billing", "err", "প্যাকেজ ও ট্রানজেকশন আইডি দিন");
  if (await db.paymentRequest.findFirst({ where: { trxId } }) || await db.smsRequest.findFirst({ where: { trxId } })) back("/billing", "err", "এই ট্রানজেকশন আইডি আগেই ব্যবহার হয়েছে");
  await db.paymentRequest.create({ data: { storeId: u.storeId, plan: pkg.id, amount: pkg.price, method, trxId } });
  back("/billing", "ok", "পেমেন্ট রিকোয়েস্ট পাঠানো হয়েছে। অ্যাডমিন যাচাই করলে প্যাকেজ চালু হবে।");
}

export async function requestSms(fd) {
  const u = await requireUser();
  const smsCount = Math.floor(Number(fd.get("smsCount") || 0));
  const trxId = String(fd.get("trxId") || "").trim().slice(0, 64);
  const method = String(fd.get("method") || "BKASH");
  if (!Number.isFinite(smsCount) || smsCount < 100 || smsCount > 1000000 || !trxId || !METHODS.includes(method)) back("/billing", "err", "১০০ থেকে ১০,০০,০০০টি SMS ও ট্রানজেকশন আইডি দিন");
  if (await db.paymentRequest.findFirst({ where: { trxId } }) || await db.smsRequest.findFirst({ where: { trxId } })) back("/billing", "err", "এই ট্রানজেকশন আইডি আগেই ব্যবহার হয়েছে");
  const { smsRate } = await getPlatform();
  await db.smsRequest.create({ data: { storeId: u.storeId, smsCount, amount: Math.ceil(smsCount * smsRate), method, trxId } });
  back("/billing", "ok", "SMS রিকোয়েস্ট পাঠানো হয়েছে। অ্যাডমিন approve করলে ব্যালেন্স যোগ হবে।");
}
