import { db } from "./db";
import { courierHistory, courierRate, courierRisk, savedCourierHistory } from "./courier-fraud";

const SEVERITY = { NEW: 0, LOW: 1, MEDIUM: 2, HIGH: 3 };

// Network-wide history by phone across ALL stores on the platform (counts only, no private data),
// plus the couriers' own history. Pass storeId to let it ask the couriers; without it only saved answers are used.
export async function fraudCheck(phone, { excludeOrderId, storeId } = {}) {
  const couriers = await courierHistory(phone, storeId);
  const orders = await db.order.findMany({
    where: { phone, ...(excludeOrderId ? { id: { not: excludeOrderId } } : {}) },
    select: { status: true, storeId: true, createdAt: true },
  });
  const total = orders.length;
  const delivered = orders.filter((o) => o.status === "DELIVERED").length;
  const returned = orders.filter((o) => o.status === "RETURNED").length;
  const cancelled = orders.filter((o) => o.status === "CANCELLED").length;
  const stores = new Set(orders.map((o) => o.storeId)).size;
  const dayAgo = Date.now() - 24 * 3600 * 1000;
  const last24h = orders.filter((o) => new Date(o.createdAt).getTime() > dayAgo).length;
  const finished = delivered + returned;
  const successRate = finished ? Math.round((delivered / finished) * 100) : null;

  let level = "NEW";
  let reasons = [];
  if (finished > 0) {
    if (successRate >= 80) level = "LOW";
    else if (successRate >= 50) level = "MEDIUM";
    else level = "HIGH";
  }
  if (returned >= 3) { level = "HIGH"; reasons.push(`${returned}টি পার্সেল রিটার্ন`); }
  if (last24h >= 3) { level = level === "LOW" ? "MEDIUM" : "HIGH"; reasons.push(`২৪ ঘণ্টায় ${last24h}টি অর্ডার`); }
  if (cancelled >= 3 && delivered === 0) { level = "HIGH"; reasons.push(`${cancelled}টি ক্যানসেল, ০ ডেলিভারি`); }
  if (successRate !== null) reasons.unshift(`সাকসেস রেট ${successRate}%`);

  const courier = courierRisk(couriers);
  if (courier.level && SEVERITY[courier.level] > SEVERITY[level]) level = courier.level;
  reasons.push(...courier.reasons);
  if (level === "NEW") reasons.push("নতুন কাস্টমার, আগের রেকর্ড নেই");

  return { phone, total, delivered, returned, cancelled, stores, last24h, successRate, level, reasons, couriers };
}

// Numbers shown next to the risk label in lists: { phone: { rate, parcels, delivered, returned, orders } }.
// Couriers' figures when known, otherwise the orders finished on EcomFlow. Reads saved data only.
export async function riskNumbers(phones) {
  const list = [...new Set(phones)];
  const [couriers, groups] = await Promise.all([
    savedCourierHistory(list),
    db.order.groupBy({ by: ["phone", "status"], where: { phone: { in: list } }, _count: true }),
  ]);
  const count = {};
  for (const g of groups) (count[g.phone] ||= {})[g.status] = g._count;
  return Object.fromEntries(list.map((phone) => {
    const c = count[phone] || {};
    const orders = Object.values(c).reduce((a, b) => a + b, 0);
    const courier = courierRate(couriers[phone] || []);
    if (courier.rate !== null) return [phone, { ...courier, orders }];
    const delivered = c.DELIVERED || 0, returned = c.RETURNED || 0, parcels = delivered + returned;
    return [phone, { rate: parcels ? Math.round((delivered / parcels) * 100) : null, parcels, delivered, returned, orders }];
  }));
}

export const RISK_LABEL = { LOW: "নিরাপদ", MEDIUM: "মাঝারি ঝুঁকি", HIGH: "উচ্চ ঝুঁকি", NEW: "নতুন" };
