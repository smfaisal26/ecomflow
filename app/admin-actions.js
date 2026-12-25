"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { db } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { gatewayUrl, callGateway, smsReady } from "@/lib/sms";
import { normalizePhone, isValidBdPhone } from "@/lib/phone";
import { FRAUD_COURIERS, readyCouriers, askCourier, resetCourierFraud } from "@/lib/courier-fraud";

const back = (path, key, msg) => redirect(`${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(msg)}`);
const str = (fd, k) => String(fd.get(k) ?? "").trim();
const num = (fd, k, d = 0) => { const n = Number(fd.get(k)); return Number.isFinite(n) && fd.get(k) !== "" ? n : d; };
const addDays = (from, days) => new Date(from.getTime() + days * 86400000);

/* ---------- companies ---------- */
export async function createCompany(fd) {
  await requireSuperAdmin();
  const name = str(fd, "storeName"), owner = str(fd, "ownerName"), email = str(fd, "email").toLowerCase(), password = str(fd, "password");
  if (!name || !owner || !email || !email.includes("@") || password.length < 6) back("/admin/companies", "err", "সব ঘর পূরণ করুন (পাসওয়ার্ড কমপক্ষে ৬ অক্ষর)");
  if (await db.user.findUnique({ where: { email } })) back("/admin/companies", "err", "এই ইমেইলে আগেই অ্যাকাউন্ট আছে");
  const pkg = str(fd, "packageId") ? await db.package.findUnique({ where: { id: str(fd, "packageId") } }) : null;
  const store = await db.store.create({
    data: {
      name, phone: str(fd, "phone") || null, apiKey: "ef_" + crypto.randomBytes(20).toString("hex"),
      plan: pkg?.id || "FREE", planExpiresAt: pkg && pkg.price > 0 ? addDays(new Date(), pkg.durationDays) : null,
      smsBalance: Math.max(0, num(fd, "smsBalance")) + (pkg?.smsBonus || 0),
    },
  });
  await db.user.create({ data: { email, name: owner, role: "OWNER", storeId: store.id, passwordHash: await bcrypt.hash(password, 10) } });
  back(`/admin/companies/${store.id}`, "ok", "কোম্পানি তৈরি হয়েছে। লগইন ইমেইল ও পাসওয়ার্ড সেলারকে দিন।");
}

export async function updateCompany(fd) {
  await requireSuperAdmin();
  const id = str(fd, "id");
  const exp = str(fd, "planExpiresAt");
  if (!(await db.store.findUnique({ where: { id } }))) back("/admin/companies", "err", "কোম্পানি পাওয়া যায়নি");
  await db.store.update({
    where: { id },
    data: {
      name: str(fd, "name") || undefined, phone: str(fd, "phone") || null,
      plan: str(fd, "packageId") || "FREE", planExpiresAt: /^\d{4}-\d{2}-\d{2}$/.test(exp) ? new Date(exp + "T23:59:59+06:00") : null,
      active: fd.get("active") === "on",
    },
  });
  back(`/admin/companies/${id}`, "ok", "সেভ হয়েছে");
}

export async function adjustSmsBalance(fd) {
  await requireSuperAdmin();
  const id = str(fd, "id");
  const delta = Math.trunc(num(fd, "delta"));
  if (!delta) back(`/admin/companies/${id}`, "err", "SMS সংখ্যা দিন (কমাতে চাইলে মাইনাস দিন)");
  if (!(await db.store.findUnique({ where: { id } }))) back("/admin/companies", "err", "কোম্পানি পাওয়া যায়নি");
  // Atomic, so SMS sent at the same moment are not lost; never below zero
  const s = await db.store.update({ where: { id }, data: { smsBalance: { increment: delta } } });
  if (s.smsBalance < 0) await db.store.updateMany({ where: { id, smsBalance: { lt: 0 } }, data: { smsBalance: 0 } });
  back(`/admin/companies/${id}`, "ok", `SMS ব্যালেন্স ${delta > 0 ? "যোগ" : "কমানো"} হয়েছে`);
}

export async function resetUserPassword(fd) {
  await requireSuperAdmin();
  const storeId = str(fd, "storeId"), password = str(fd, "password");
  if (password.length < 6) back(`/admin/companies/${storeId}`, "err", "পাসওয়ার্ড কমপক্ষে ৬ অক্ষর");
  await db.user.updateMany({ where: { id: str(fd, "userId"), storeId }, data: { passwordHash: await bcrypt.hash(password, 10) } });
  back(`/admin/companies/${storeId}`, "ok", "পাসওয়ার্ড বদলানো হয়েছে");
}

/* ---------- packages ---------- */
export async function savePackage(fd) {
  await requireSuperAdmin();
  const id = str(fd, "id");
  const data = {
    name: str(fd, "name"), price: num(fd, "price"), durationDays: Math.max(1, Math.trunc(num(fd, "durationDays", 30))),
    orderLimit: Math.max(0, Math.trunc(num(fd, "orderLimit"))), staffLimit: Math.max(1, Math.trunc(num(fd, "staffLimit", 1))),
    smsBonus: Math.max(0, Math.trunc(num(fd, "smsBonus"))), features: str(fd, "features") || null,
    sort: Math.trunc(num(fd, "sort")), active: fd.get("active") === "on", isDefault: fd.get("isDefault") === "on",
  };
  if (!data.name) back("/admin/packages", "err", "প্যাকেজের নাম দিন");
  data.price = Math.max(0, data.price);
  const saved = id ? await db.package.update({ where: { id }, data }) : await db.package.create({ data });
  if (data.isDefault) await db.package.updateMany({ where: { id: { not: saved.id } }, data: { isDefault: false } });
  back("/admin/packages", "ok", id ? "প্যাকেজ আপডেট হয়েছে" : "নতুন প্যাকেজ তৈরি হয়েছে");
}

/* ---------- platform settings ---------- */
export async function savePlatform(fd) {
  await requireSuperAdmin();
  const data = {
    smsProvider: str(fd, "smsProvider") === "CUSTOM" ? "CUSTOM" : "TEST", smsApiKey: str(fd, "smsApiKey") || null, smsSenderId: str(fd, "smsSenderId") || null,
    smsUrl: str(fd, "smsUrl") || null, smsMethod: str(fd, "smsMethod") === "POST" ? "POST" : "GET",
    smsSuccess: str(fd, "smsSuccess") || null, smsBalanceUrl: str(fd, "smsBalanceUrl") || null,
    smsRate: Math.max(0, num(fd, "smsRate", 0.5)), bkashNumber: str(fd, "bkashNumber") || null, nagadNumber: str(fd, "nagadNumber") || null,
    allowSignup: fd.get("allowSignup") === "on",
  };
  for (const u of [data.smsUrl, data.smsBalanceUrl]) if (u && !/^https?:\/\//i.test(u)) back("/admin/settings", "err", "API URL অবশ্যই http:// বা https:// দিয়ে শুরু হবে");
  if (data.smsProvider === "CUSTOM" && !data.smsUrl) back("/admin/settings", "err", "Custom API চালু করতে SMS পাঠানোর URL দিন");
  await db.platformSetting.upsert({ where: { id: "main" }, update: data, create: { id: "main", ...data } });
  back("/admin/settings", "ok", "সেটিংস সেভ হয়েছে");
}

export async function checkSmsBalance() {
  await requireSuperAdmin();
  const p = await db.platformSetting.findUnique({ where: { id: "main" } });
  if (!p?.smsBalanceUrl) back("/admin/settings", "err", "আগে ব্যালেন্স চেকের URL দিন");
  let msg;
  try {
    const r = await fetch(gatewayUrl(p.smsBalanceUrl, p), { cache: "no-store" });
    msg = "গেটওয়ে উত্তর: " + (await r.text()).slice(0, 200);
  } catch (e) { msg = "ব্যালেন্স চেক ব্যর্থ: " + e.message; }
  back("/admin/settings", "ok", msg);
}

// Send one SMS to check the gateway setup. Does not use any company's balance.
export async function sendTestSms(fd) {
  await requireSuperAdmin();
  const p = await db.platformSetting.findUnique({ where: { id: "main" } });
  if (!p || !smsReady(p)) back("/admin/settings", "err", "আগে Custom API চালু করে URL সেভ করুন");
  const phone = normalizePhone(str(fd, "phone"));
  if (!isValidBdPhone(phone)) back("/admin/settings", "err", "সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)");
  const { ok, response } = await callGateway(p, phone, str(fd, "message") || "EcomFlow test SMS");
  back("/admin/settings", ok ? "ok" : "err", (ok ? "টেস্ট SMS পাঠানো হয়েছে। " : "টেস্ট SMS ব্যর্থ। ") + response.slice(0, 250));
}

/* ---------- courier fraud check ---------- */
export async function saveFraudApi(fd) {
  await requireSuperAdmin();
  const data = {
    fraudSteadfastOn: fd.get("fraudSteadfastOn") === "on", fraudPathaoOn: fd.get("fraudPathaoOn") === "on", fraudRedxOn: fd.get("fraudRedxOn") === "on",
    fraudPathaoUser: str(fd, "fraudPathaoUser") || null, fraudRedxPhone: normalizePhone(str(fd, "fraudRedxPhone")) || null,
    fraudDailyLimit: Math.max(0, Math.trunc(num(fd, "fraudDailyLimit", 20))),
  };
  // Saved secrets are never sent to the browser; an empty box means "keep the old one"
  for (const k of ["fraudSteadfastKey", "fraudSteadfastSecret", "fraudPathaoPass", "fraudRedxPass"]) if (str(fd, k)) data[k] = str(fd, k);
  const p = await db.platformSetting.upsert({ where: { id: "main" }, update: data, create: { id: "main", ...data } });
  resetCourierFraud();
  const incomplete = Object.entries({ STEADFAST: p.fraudSteadfastOn, PATHAO: p.fraudPathaoOn, REDX: p.fraudRedxOn })
    .filter(([k, on]) => on && !FRAUD_COURIERS[k].ready(p)).map(([k]) => FRAUD_COURIERS[k].name);
  if (incomplete.length) back("/admin/fraud", "err", `সেভ হয়েছে, কিন্তু ${incomplete.join(", ")}-এর সব ঘর পূরণ হয়নি, তাই চালু হয়নি`);
  back("/admin/fraud", "ok", "সেভ হয়েছে। সব কোম্পানির ফ্রড চেকে এখন থেকে এই সেটিংস কাজ করবে।");
}

// Ask every active courier about one number and show the exact answer or error
export async function testFraudApi(fd) {
  await requireSuperAdmin();
  const p = await db.platformSetting.findUnique({ where: { id: "main" } });
  const active = p ? readyCouriers(p) : [];
  if (!active.length) back("/admin/fraud", "err", "আগে অন্তত একটি কুরিয়ার চালু করে সেভ করুন");
  const phone = normalizePhone(str(fd, "phone"));
  if (!isValidBdPhone(phone)) back("/admin/fraud", "err", "সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)");
  resetCourierFraud();
  const res = await Promise.all(active.map((c) => askCourier(p, c, phone)));
  const line = (r) => r.error ? `❌ ${r.name}: ${r.error}`
    : `✅ ${r.name}: ${r.total === 0 ? "রেকর্ড নেই" : [r.total !== null ? `${r.total}টি পার্সেল` : r.range && `${r.range}টি পার্সেল`, r.rate !== null && `সাকসেস ${r.rate}%`, r.rating].filter(Boolean).join(", ")}`;
  back("/admin/fraud", res.some((r) => r.error) ? "err" : "ok", res.map(line).join(" · "));
}

/* ---------- requests ---------- */
export async function reviewPayment(fd) {
  await requireSuperAdmin();
  const p = await db.paymentRequest.findUnique({ where: { id: str(fd, "id") }, include: { store: true } });
  if (!p || p.status !== "PENDING") return revalidatePath("/admin/requests");
  const approve = fd.get("decision") === "approve";
  // Only the first click counts (no double approval)
  const claimed = await db.paymentRequest.updateMany({ where: { id: p.id, status: "PENDING" }, data: { status: approve ? "APPROVED" : "REJECTED" } });
  if (approve && claimed.count === 1) {
    const pkg = await db.package.findUnique({ where: { id: p.plan } });
    const s = p.store;
    const base = s.plan === p.plan && s.planExpiresAt && s.planExpiresAt > new Date() ? s.planExpiresAt : new Date();
    await db.store.update({
      where: { id: s.id },
      data: { plan: p.plan, planExpiresAt: addDays(base, pkg?.durationDays || 30), smsBalance: { increment: pkg?.smsBonus || 0 } },
    });
  }
  revalidatePath("/admin/requests");
}

export async function reviewSmsRequest(fd) {
  await requireSuperAdmin();
  const r = await db.smsRequest.findUnique({ where: { id: str(fd, "id") } });
  if (!r || r.status !== "PENDING") return revalidatePath("/admin/requests");
  const approve = fd.get("decision") === "approve";
  const claimed = await db.smsRequest.updateMany({ where: { id: r.id, status: "PENDING" }, data: { status: approve ? "APPROVED" : "REJECTED" } });
  if (approve && claimed.count === 1) await db.store.update({ where: { id: r.storeId }, data: { smsBalance: { increment: r.smsCount } } });
  revalidatePath("/admin/requests");
}
