"use server";
import crypto from "crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { baseUrl, visitorIp } from "@/lib/baseUrl";
import { browserEvent, sendMeta } from "@/lib/tracking";

const back = (key, msg) => redirect(`/tracking?${key}=${encodeURIComponent(msg)}`);
async function owner() {
  const u = await requireUser();
  if (u.role !== "OWNER" || !u.store.active) back("err", "শুধু মালিক ট্র্যাকিং বদলাতে পারবেন");
  return u;
}

export async function saveTracking(fd) {
  const u = await owner();
  const get = (k) => String(fd.get(k) || "").trim();
  const metaPixelId = get("metaPixelId") || null;
  const token = get("metaCapiToken");
  const trackingOn = fd.get("trackingOn") === "on";
  if (metaPixelId && !/^\d{10,20}$/.test(metaPixelId)) back("err", "Pixel ID শুধু সংখ্যা হবে (সাধারণত ১৫-১৬ অঙ্ক, ইংরেজিতে)");
  if (token && !/^[A-Za-z0-9_|-]{30,600}$/.test(token)) back("err", "Access Token ঠিকমতো কপি হয়নি, আবার কপি করে দিন");
  if (trackingOn && !metaPixelId) back("err", "ট্র্যাকিং চালু করতে Pixel ID দিন");
  const data = {
    metaPixelId, trackingOn, metaTestCode: get("metaTestCode").slice(0, 50) || null,
    metaPurchaseOn: get("metaPurchaseOn") === "CONFIRMED" ? "CONFIRMED" : "PLACED",
  };
  if (token) data.metaCapiToken = token;
  // A token belongs to its pixel, so a new pixel does not keep the old one
  else if (fd.get("removeToken") === "on" || metaPixelId !== u.store.metaPixelId) data.metaCapiToken = null;
  const hasToken = data.metaCapiToken === undefined ? !!u.store.metaCapiToken : !!data.metaCapiToken;
  if (trackingOn && data.metaPurchaseOn === "CONFIRMED" && !hasToken) back("err", "কনফার্মের সময় Purchase পাঠাতে এই Pixel-এর Access Token লাগবে");
  await db.store.update({ where: { id: u.storeId }, data });
  const lost = u.store.metaCapiToken && data.metaCapiToken === null && fd.get("removeToken") !== "on";
  back("ok", lost ? "সেভ হয়েছে। Pixel ID বদলেছে, তাই নতুন Pixel-এর Access Token দিন।" : "সেভ হয়েছে");
}

export async function testTracking() {
  const { store } = await owner();
  if (!store.metaPixelId || !store.metaCapiToken) back("err", "আগে Pixel ID ও Access Token সেভ করুন");
  if (!store.metaTestCode) back("err", "আগে Test Event Code সেভ করুন");
  const h = await headers();
  const event = browserEvent({
    name: "EcomFlowTest", eventId: crypto.randomUUID(), url: `${baseUrl(h)}/tracking`,
    ip: visitorIp(h), userAgent: h.get("user-agent") || "EcomFlow",
  });
  const { ok, error } = await sendMeta(store, event, store.metaTestCode);
  if (!ok) back("err", "Meta গ্রহণ করেনি: " + error);
  back("ok", "Meta টেস্ট ইভেন্ট পেয়েছে। Events Manager → Test Events-এ \"EcomFlowTest\" দেখা যাবে।");
}
