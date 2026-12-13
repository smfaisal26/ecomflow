import { db } from "./db";
import { getPlatform } from "./platform";

export function fillTemplate(tpl, order, store) {
  return tpl
    .replaceAll("{name}", order.customerName)
    .replaceAll("{orderNo}", String(order.orderNo))
    .replaceAll("{amount}", String(order.codAmount ?? order.totalAmount))
    .replaceAll("{tracking}", order.trackingCode || order.consignmentId || "-")
    .replaceAll("{store}", store.name);
}

// Bangla (unicode) SMS: 70 chars single, 67 per part when longer
export function smsParts(message) {
  const unicode = /[^\x00-\x7F]/.test(message);
  const [single, multi] = unicode ? [70, 67] : [160, 153];
  return message.length <= single ? 1 : Math.ceil(message.length / multi);
}

// Platform-wide gateway (set by super admin). Each company pays from its own SMS balance.
export async function sendSms(store, phone, message, orderId) {
  const platform = await getPlatform();
  const log = (status, response) => db.smsLog.create({ data: { storeId: store.id, orderId, phone, message, status, response } });

  if (platform.smsProvider !== "BULKSMSBD" || !platform.smsApiKey) {
    return log("TEST", "Test mode: SMS gateway চালু নেই, শুধু লগ করা হয়েছে");
  }
  const parts = smsParts(message);
  const charged = await db.store.updateMany({ where: { id: store.id, smsBalance: { gte: parts } }, data: { smsBalance: { decrement: parts } } });
  if (charged.count === 0) return log("NO_BALANCE", `SMS ব্যালেন্স নেই (${parts}টি SMS লাগবে)`);

  let status = "FAILED", response = "";
  try {
    const url = new URL("http://bulksmsbd.net/api/smsapi");
    url.searchParams.set("api_key", platform.smsApiKey);
    url.searchParams.set("type", "text");
    url.searchParams.set("number", "88" + phone);
    url.searchParams.set("senderid", platform.smsSenderId || "");
    url.searchParams.set("message", message);
    const r = await fetch(url, { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    status = j.response_code === 202 ? "SENT" : "FAILED";
    response = JSON.stringify(j).slice(0, 500);
  } catch (e) {
    response = String(e.message || e);
  }
  if (status !== "SENT") await db.store.update({ where: { id: store.id }, data: { smsBalance: { increment: parts } } });
  return log(status, response);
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
