import { db } from "./db";

export function fillTemplate(tpl, order, store) {
  return tpl
    .replaceAll("{name}", order.customerName)
    .replaceAll("{orderNo}", String(order.orderNo))
    .replaceAll("{amount}", String(order.codAmount ?? order.totalAmount))
    .replaceAll("{tracking}", order.trackingCode || order.consignmentId || "-")
    .replaceAll("{store}", store.name);
}

export async function sendSms(store, phone, message, orderId) {
  let status = "TEST", response = "Test mode: SMS পাঠানো হয়নি, শুধু লগ করা হয়েছে";
  if (store.smsProvider === "BULKSMSBD" && store.smsApiKey) {
    try {
      const url = new URL("http://bulksmsbd.net/api/smsapi");
      url.searchParams.set("api_key", store.smsApiKey);
      url.searchParams.set("type", "text");
      url.searchParams.set("number", "88" + phone);
      url.searchParams.set("senderid", store.smsSenderId || "");
      url.searchParams.set("message", message);
      const r = await fetch(url, { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      status = j.response_code === 202 ? "SENT" : "FAILED";
      response = JSON.stringify(j).slice(0, 500);
    } catch (e) {
      status = "FAILED"; response = String(e.message || e);
    }
  }
  return db.smsLog.create({ data: { storeId: store.id, orderId, phone, message, status, response } });
}

export async function notifyOrder(store, order, event) {
  const map = {
    placed: [store.smsOnPlaced, store.tplPlaced],
    confirmed: [store.smsOnConfirmed, store.tplConfirmed],
    shipped: [store.smsOnShipped, store.tplShipped],
  };
  const [enabled, tpl] = map[event] || [];
  if (!enabled) return null;
  return sendSms(store, order.phone, fillTemplate(tpl, order, store), order.id);
}
