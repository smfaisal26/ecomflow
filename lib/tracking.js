// Meta Pixel + Conversions API. Every company has its own pixel ID and access token.
import crypto from "crypto";
import { after } from "next/server";
import { db } from "./db";

// META_GRAPH_URL is only changed in tests
const GRAPH = process.env.META_GRAPH_URL || "https://graph.facebook.com/v26.0";
const DAY = 24 * 60 * 60 * 1000;

export const CAPI_LABEL = { SENDING: "পাঠানো হচ্ছে", SENT: "পাঠানো হয়েছে", FAILED: "ব্যর্থ", SKIPPED: "পাঠানো হয়নি" };
// Events a visitor's browser may send. Purchase is not here: it only comes from a real order.
export const BROWSER_EVENTS = ["PageView", "ViewContent", "AddToCart", "InitiateCheckout"];

export const pixelReady = (s) => !!(s.active && s.trackingOn && s.metaPixelId);
export const capiReady = (s) => !!(pixelReady(s) && s.metaCapiToken);

const text = (v, max) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const sha = (v) => crypto.createHash("sha256").update(v).digest("hex");
const fbCookie = (v) => (typeof v === "string" && /^fb\.\d+\.\d+\..+$/.test(v) && v.length <= 600 ? v : null);
const webUrl = (v) => (typeof v === "string" && /^https?:\/\//.test(v) ? v.slice(0, 1000) : null);

/** Browser details that a website sends along with an order. */
export function orderTracking(input) {
  return {
    eventId: text(input.eventId, 100) || crypto.randomUUID(),
    fbp: fbCookie(input.fbp), fbc: fbCookie(input.fbc),
    clientIp: text(input.clientIp, 45), userAgent: text(input.userAgent, 500), sourceUrl: webUrl(input.sourceUrl),
  };
}

const compact = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== ""));

/** Send one event to the company's own pixel. Returns { ok, error }. Never throws. */
export async function sendMeta(store, event, testCode) {
  try {
    const r = await fetch(`${GRAPH}/${store.metaPixelId}/events`, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(10000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: [event], access_token: store.metaCapiToken, ...(testCode ? { test_event_code: testCode } : {}) }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.events_received) return { ok: true };
    const e = j.error || {};
    return { ok: false, error: String(e.error_user_msg || e.message || `HTTP ${r.status}`).replaceAll(store.metaCapiToken, "***").slice(0, 300) };
  } catch (e) {
    return { ok: false, error: e.name === "TimeoutError" ? "Meta সাড়া দেয়নি" : "Meta-তে সংযোগ হয়নি" };
  }
}

export function browserEvent({ name, eventId, url, fbp, fbc, ip, userAgent, custom }) {
  return compact({
    event_name: name, event_time: Math.floor(Date.now() / 1000), event_id: text(eventId, 100),
    action_source: "website", event_source_url: webUrl(url),
    user_data: compact({ client_ip_address: text(ip, 45), client_user_agent: text(userAgent, 500), fbp: fbCookie(fbp), fbc: fbCookie(fbc) }),
    custom_data: cleanCustom(custom),
  });
}

function cleanCustom(c) {
  if (!c || typeof c !== "object") return undefined;
  const value = Number(c.value);
  const out = compact({
    value: c.value !== undefined && Number.isFinite(value) && value >= 0 ? value : null,
    currency: /^[A-Z]{3}$/.test(c.currency) ? c.currency : null,
    content_name: text(c.content_name, 200),
    content_type: c.content_type === "product" ? "product" : null,
    content_ids: Array.isArray(c.content_ids) ? c.content_ids.slice(0, 50).map((x) => String(x).slice(0, 100)) : null,
  });
  return Object.keys(out).length ? out : undefined;
}

function purchaseEvent(o) {
  return {
    event_name: "Purchase", event_time: Math.floor(new Date(o.capiAt).getTime() / 1000), event_id: o.eventId,
    action_source: "website", event_source_url: o.sourceUrl,
    user_data: compact({
      ph: [sha("88" + o.phone)], country: [sha("bd")], external_id: [sha("88" + o.phone)],
      client_ip_address: o.clientIp, client_user_agent: o.userAgent, fbp: o.fbp, fbc: o.fbc,
    }),
    custom_data: { value: o.totalAmount, currency: "BDT", order_id: String(o.orderNo) },
  };
}

async function deliver(store, order) {
  const { ok, error } = await sendMeta(store, purchaseEvent(order));
  await db.order.update({ where: { id: order.id }, data: { capiStatus: ok ? "SENT" : "FAILED", capiError: ok ? null : error } });
  return ok;
}

/** Report the sale to Meta after the response is sent, at the moment the company chose. Once per order. */
export function trackPurchase(store, order, moment) {
  if (!capiReady(store) || store.metaPurchaseOn !== moment || !order.eventId || order.capiStatus) return;
  after(async () => {
    try {
      // Meta requires these two for website sales
      const missing = !order.userAgent || !order.sourceUrl;
      const capiAt = new Date();
      const claimed = await db.order.updateMany({
        where: { id: order.id, capiStatus: null },
        data: missing ? { capiStatus: "SKIPPED", capiError: "ওয়েবসাইট থেকে ভিজিটরের তথ্য আসেনি" } : { capiStatus: "SENDING", capiAt },
      });
      if (claimed.count && !missing) await deliver(store, { ...order, capiAt });
    } catch (e) {
      console.error("Purchase tracking failed:", e.message);
    }
  });
}

/** Called by cron. Meta drops repeats of the same event ID, and refuses events older than 7 days. */
export async function retryPurchases() {
  const now = Date.now();
  const orders = await db.order.findMany({
    where: {
      capiAt: { gt: new Date(now - 6 * DAY) },
      OR: [{ capiStatus: "FAILED" }, { capiStatus: "SENDING", capiAt: { lt: new Date(now - 10 * 60 * 1000) } }],
    },
    include: { store: true }, orderBy: { capiAt: "asc" }, take: 200,
  });
  const broken = new Set(); // after one failure, leave that company for the next run
  let sent = 0, failed = 0;
  for (const { store, ...o } of orders) {
    if (!capiReady(store) || broken.has(store.id)) continue;
    if (await deliver(store, o)) sent++;
    else { failed++; broken.add(store.id); }
  }
  return { sent, failed };
}
