import { db } from "./db";
import { getPlatform } from "./platform";

// Customer delivery history from the couriers, using the ONE set of accounts the super admin
// saved. Every company shares it, so answers are cached per phone to save the couriers' quota.
const FRESH_MS = 7 * 24 * 3600 * 1000;
const DEADLINE_MS = 8000; // an incoming order must never wait longer than this for a courier

export const FRAUD_COURIERS = {
  STEADFAST: { name: "Steadfast", ready: (p) => p.fraudSteadfastOn && p.fraudSteadfastKey && p.fraudSteadfastSecret, lookup: steadfast },
  PATHAO: { name: "Pathao", ready: (p) => p.fraudPathaoOn && p.fraudPathaoUser && p.fraudPathaoPass, lookup: pathao },
  REDX: { name: "RedX", ready: (p) => p.fraudRedxOn && p.fraudRedxPhone && p.fraudRedxPass, lookup: redx },
};
export const readyCouriers = (p) => Object.keys(FRAUD_COURIERS).filter((k) => FRAUD_COURIERS[k].ready(p));

// Login tokens and pauses after errors. On globalThis because Next can load this file more than once.
const mem = (globalThis.__courierFraud ||= { tokens: {}, pausedUntil: {} });
export function resetCourierFraud() { mem.tokens = {}; mem.pausedUntil = {}; }

class CourierError extends Error {
  constructor(message, pauseMin = 0) { super(message); this.pauseMin = pauseMin; }
}
const int = (v) => (v !== null && v !== "" && Number.isFinite(Number(v)) ? Math.max(0, Math.trunc(Number(v))) : null);
const pct = (v) => (v !== null && v !== undefined && Number.isFinite(Number(v)) ? Math.min(100, Math.max(0, Math.round(Number(v)))) : null);

async function call(url, opts, signal) {
  let r;
  try {
    r = await fetch(url, { ...opts, signal, cache: "no-store" });
  } catch (e) {
    throw new CourierError(signal.aborted ? "সময়মতো উত্তর আসেনি" : "সংযোগ হয়নি", 5);
  }
  const j = await r.json().catch(() => null);
  if (r.status === 429) throw new CourierError("কুরিয়ারের চেক লিমিট শেষ", 60);
  if (r.status === 401 || r.status === 403) throw Object.assign(new CourierError(`লগইন/API key ভুল বা অনুমতি নেই (HTTP ${r.status})`, 30), { auth: true });
  if (!r.ok || !j || typeof j !== "object") throw new CourierError(`সঠিক উত্তর আসেনি (HTTP ${r.status})`, 5);
  return j;
}

/* Each lookup returns { total, delivered, cancelled, rate, range, reports, rating }; null = courier did not say */
const counts = (total, delivered) => {
  if (total === null || delivered === null || delivered > total) throw new CourierError("উত্তরের ফরম্যাট বদলে গেছে", 5);
  return { total, delivered, cancelled: total - delivered, rate: total ? Math.round((delivered / total) * 100) : null };
};

// Official API. The older /fraud_check/{phone} was retired in Sept 2026 and answers 0 for everyone.
async function steadfast(p, phone, signal) {
  const j = await call(`https://portal.packzy.com/api/v1/fraud_check/score/${phone}`, {
    headers: { "Api-Key": p.fraudSteadfastKey, "Secret-Key": p.fraudSteadfastSecret, Accept: "application/json" },
  }, signal);
  if (j.error) throw new CourierError(String(j.error).slice(0, 150), 60);
  if (!("delivery_ratio" in j) || (j.status !== undefined && Number(j.status) !== 200)) throw new CourierError("উত্তরের ফরম্যাট বদলে গেছে", 5);
  const reports = j.doubtful_reports ? 0 : int(j.total_reports) || 0;
  const delivered = int(j.delivered_count), cancelled = int(j.cancelled_count);
  if (delivered !== null && cancelled !== null) return { ...counts(delivered + cancelled, delivered), reports };
  // Usually only a ratio and a range such as "2" or "25+" are given
  const range = j.volume_range ? String(j.volume_range).slice(0, 20) : null;
  const rate = pct(j.delivery_ratio);
  const none = range ? minParcels({ range }) === 0 : !rate;
  return { total: none ? 0 : null, delivered: none ? 0 : null, cancelled: none ? 0 : null, rate: none ? null : rate, range: none ? null : range, reports };
}

// Pathao and RedX have no public fraud API; these are the calls their own merchant panels make.
async function withToken(key, login, use) {
  const saved = mem.tokens[key];
  if (saved && saved.until > Date.now()) {
    try { return await use(saved.token); } catch (e) { if (!e.auth) throw e; delete mem.tokens[key]; }
  }
  const token = await login();
  if (!token) throw new CourierError("লগইন হয়নি", 30);
  mem.tokens[key] = { token, until: Date.now() + 50 * 60 * 1000 };
  return use(token);
}
const post = (body, headers) => ({ method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", ...headers }, body: JSON.stringify(body) });

function pathao(p, phone, signal) {
  const base = "https://merchant.pathao.com/api/v1";
  return withToken("PATHAO",
    async () => (await call(`${base}/login`, post({ username: p.fraudPathaoUser, password: p.fraudPathaoPass }), signal)).access_token?.trim(),
    async (token) => {
      const { data } = await call(`${base}/user/success`, post({ phone }, { Authorization: `Bearer ${token}` }), signal);
      if (!data || typeof data !== "object") throw new CourierError("উত্তরের ফরম্যাট বদলে গেছে", 5);
      const c = data.customer || {};
      const rating = data.customer_rating || c.rating || null;
      const total = int(c.total_delivery ?? null), delivered = int(c.successful_delivery ?? null);
      // Some accounts only get a rating, never numbers
      if (data.show_count === false || total === null) {
        if (!rating) throw new CourierError("উত্তরের ফরম্যাট বদলে গেছে", 5);
        return { total: null, delivered: null, cancelled: null, rate: null, rating: String(rating) };
      }
      return { ...counts(total, delivered), rating: rating && String(rating) };
    });
}

function redx(p, phone, signal) {
  return withToken("REDX",
    async () => (await call("https://api.redx.com.bd/v4/auth/login", post({ phone: "88" + p.fraudRedxPhone, password: p.fraudRedxPass }), signal)).data?.accessToken,
    async (token) => {
      const { data } = await call(`https://redx.com.bd/api/redx_se/admin/parcel/customer-success-return-rate?phoneNumber=88${phone}`,
        { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } }, signal);
      return counts(int(data?.totalParcels ?? null), int(data?.deliveredParcels ?? null));
    });
}

// Ask one courier now. Never throws: { courier, name, ...result } or { courier, name, error }.
export async function askCourier(p, courier, phone) {
  const { name, lookup } = FRAUD_COURIERS[courier];
  try {
    return { courier, name, ...(await lookup(p, phone, AbortSignal.timeout(DEADLINE_MS))) };
  } catch (e) {
    if (e.pauseMin) mem.pausedUntil[courier] = Date.now() + e.pauseMin * 60000;
    if (!(e instanceof CourierError)) console.error("Courier fraud check failed:", courier, e.message);
    return { courier, name, error: e instanceof CourierError ? e.message : "চেক করা যায়নি" };
  }
}

// Has this company used up its share of new lookups for the last 24 hours?
async function overLimit(p, storeId) {
  const rows = await db.courierCheck.findMany({
    where: { storeId, checkedAt: { gte: new Date(Date.now() - 24 * 3600 * 1000) } }, distinct: ["phone"], select: { phone: true },
  });
  return rows.length >= p.fraudDailyLimit;
}

// storeId given = may ask the couriers when nothing fresh is saved. Without it only saved answers are used.
export async function courierHistory(phone, storeId) {
  const p = await getPlatform();
  const active = readyCouriers(p);
  if (!active.length) return [];
  const saved = await db.courierCheck.findMany({ where: { phone, courier: { in: active } } });
  const fromSaved = (r) => ({ courier: r.courier, name: FRAUD_COURIERS[r.courier].name, ...JSON.parse(r.data), checkedAt: r.checkedAt });
  if (!storeId) return active.map((c) => saved.find((r) => r.courier === c)).filter(Boolean).map(fromSaved);

  const fresh = saved.filter((r) => Date.now() - r.checkedAt.getTime() < FRESH_MS);
  const missing = active.filter((c) => !fresh.some((r) => r.courier === c));
  const limited = missing.length > 0 && (await overLimit(p, storeId));
  const asked = await Promise.all(missing.map(async (courier) => {
    const name = FRAUD_COURIERS[courier].name;
    if (limited) return { courier, name, error: "আজকের কুরিয়ার চেক লিমিট শেষ" };
    if (mem.pausedUntil[courier] > Date.now()) return { courier, name, error: "এখন পাওয়া যাচ্ছে না" };
    const r = await askCourier(p, courier, phone);
    // Companies do not need the reason; the super admin sees it with the test button
    if (r.error) return { courier, name, error: "এখন পাওয়া যাচ্ছে না" };
    const { courier: _c, name: _n, ...result } = r;
    const row = { data: JSON.stringify(result), storeId, checkedAt: new Date() };
    await db.courierCheck.upsert({ where: { phone_courier: { phone, courier } }, update: row, create: { phone, courier, ...row } }).catch(() => {});
    return { ...r, checkedAt: row.checkedAt };
  }));
  const all = [...fresh.map(fromSaved), ...asked];
  return active.map((c) => all.find((r) => r.courier === c));
}

// Saved answers for many phones at once, without asking the couriers: { phone: [answers] }
export async function savedCourierHistory(phones) {
  const active = readyCouriers(await getPlatform());
  const byPhone = {};
  if (!active.length) return byPhone;
  const saved = await db.courierCheck.findMany({ where: { phone: { in: phones }, courier: { in: active } } });
  for (const r of saved) (byPhone[r.phone] ||= []).push({ courier: r.courier, ...JSON.parse(r.data) });
  return byPhone;
}

// Smallest number of parcels we can be sure of ("25+" = 25, "5-10" = 5)
export function minParcels(r) {
  return r.total ?? (parseInt(String(r.range || "").match(/\d+/)?.[0] ?? "1", 10));
}

// Success rate over all couriers, weighted by parcels. rate null = no numbers known.
// delivered/returned are null when a courier gave only a ratio, because the total is then a minimum.
export function courierRate(list) {
  const known = list.filter((r) => !r.error && r.rate !== null && r.rate !== undefined);
  const parcels = known.reduce((n, r) => n + minParcels(r), 0);
  const rate = parcels ? Math.round(known.reduce((n, r) => n + r.rate * minParcels(r), 0) / parcels) : null;
  const exact = parcels > 0 && known.every((r) => r.total !== null && r.delivered !== null);
  const delivered = exact ? known.reduce((n, r) => n + r.delivered, 0) : null;
  return { rate, parcels, delivered, returned: exact ? parcels - delivered : null };
}

// One risk level from all couriers, weighted by parcels. null = couriers know nothing about this number.
export function courierRisk(list) {
  const reasons = [];
  let level = null;
  const { rate, parcels } = courierRate(list);
  if (parcels > 0) {
    level = rate >= 80 ? "LOW" : rate >= 50 || parcels < 3 ? "MEDIUM" : "HIGH"; // one or two parcels are not enough to call someone high risk
    reasons.push(`কুরিয়ারে সাকসেস রেট ${rate}%`);
  }
  const ratings = list.map((r) => String(r.rating || "").toLowerCase());
  if (ratings.includes("fraud_customer")) { level = "HIGH"; reasons.push("Pathao ফ্রড কাস্টমার বলেছে"); }
  else if (!level && ratings.some((x) => x === "good_customer" || x === "excellent_customer")) { level = "LOW"; reasons.push("Pathao ভালো কাস্টমার বলেছে"); }
  const reports = list.reduce((n, r) => n + (r.reports || 0), 0);
  if (reports) { if (level !== "HIGH") level = "MEDIUM"; reasons.push(`Steadfast-এ ${reports}টি অভিযোগ`); }
  return { level, reasons };
}
