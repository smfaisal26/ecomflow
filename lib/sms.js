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

export const smsReady = (p) => p.smsProvider === "CUSTOM" && !!p.smsUrl;

// Fill the gateway URL the super admin set. Values are URL-encoded.
export function gatewayUrl(template, p, phone = "", message = "") {
  const v = {
    api_key: p.smsApiKey || "", sender_id: p.smsSenderId || "",
    number: "88" + phone, number11: phone, message,
  };
  return template.replace(/\{(api_key|sender_id|number11|number|message)\}/g, (_, k) => encodeURIComponent(v[k]));
}

// Call the gateway. Returns { ok, response }. Never throws.
export async function callGateway(p, phone, message) {
  try {
    const full = gatewayUrl(p.smsUrl, p, phone, message);
    let r;
    if (p.smsMethod === "POST") {
      const [base, query = ""] = full.split("?");
      r = await fetch(base, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: query, cache: "no-store" });
    } else {
      r = await fetch(full, { cache: "no-store" });
    }
    const text = (await r.text()).slice(0, 500);
    const want = (p.smsSuccess || "").trim().toLowerCase();
    const ok = r.ok && (!want || text.toLowerCase().includes(want));
    return { ok, response: `HTTP ${r.status}: ${text}` };
  } catch (e) {
    return { ok: false, response: String(e.message || e).slice(0, 300) };
  }
}

// Platform-wide gateway (set by super admin). Each company pays from its own SMS balance.
export async function sendSms(store, phone, message, orderId) {
  const platform = await getPlatform();
  const log = (status, response) => db.smsLog.create({ data: { storeId: store.id, orderId, phone, message, status, response } });

  if (!smsReady(platform)) return log("TEST", "Test mode: SMS gateway চালু নেই, শুধু লগ করা হয়েছে");
  const parts = smsParts(message);
  const charged = await db.store.updateMany({ where: { id: store.id, smsBalance: { gte: parts } }, data: { smsBalance: { decrement: parts } } });
  if (charged.count === 0) return log("NO_BALANCE", `SMS ব্যালেন্স নেই (${parts}টি SMS লাগবে)`);

  const { ok, response } = await callGateway(platform, phone, message);
  if (!ok) await db.store.update({ where: { id: store.id }, data: { smsBalance: { increment: parts } } });
  return log(ok ? "SENT" : "FAILED", response);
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
