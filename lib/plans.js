import { db } from "./db";

// Fixed ids so concurrent first requests cannot create duplicates
const DEFAULTS = [
  { id: "pkg_free", name: "Free", price: 0, durationDays: 30, orderLimit: 50, staffLimit: 1, smsBonus: 0, sort: 0, isDefault: true },
  { id: "pkg_starter", name: "Starter", price: 990, durationDays: 30, orderLimit: 1000, staffLimit: 3, smsBonus: 100, sort: 1 },
  { id: "pkg_pro", name: "Pro", price: 2490, durationDays: 30, orderLimit: 10000, staffLimit: 10, smsBonus: 500, sort: 2 },
];

export async function ensurePackages() {
  if ((await db.package.count()) > 0) return;
  for (const p of DEFAULTS) {
    try { await db.package.create({ data: p }); } catch {} // already created by a parallel request
  }
}

export async function listPackages({ all = false } = {}) {
  await ensurePackages();
  return db.package.findMany({ where: all ? {} : { active: true }, orderBy: [{ sort: "asc" }, { price: "asc" }] });
}

export async function defaultPackage() {
  await ensurePackages();
  return (await db.package.findFirst({ where: { isDefault: true } })) || db.package.findFirst({ orderBy: { price: "asc" } });
}

export function isExpired(store) {
  return !!(store.planExpiresAt && new Date(store.planExpiresAt) < new Date());
}

// The package a company is currently entitled to (default package if none or expired)
export async function storePackage(store) {
  if (store.plan && !isExpired(store)) {
    const p = await db.package.findUnique({ where: { id: store.plan } });
    if (p) return p;
  }
  return defaultPackage();
}

// Start of the current month in Bangladesh time (UTC+6), whatever the server's time zone
const BD_OFFSET = 6 * 3600 * 1000;
export function monthStart() {
  const bd = new Date(Date.now() + BD_OFFSET);
  return new Date(Date.UTC(bd.getUTCFullYear(), bd.getUTCMonth(), 1) - BD_OFFSET);
}

// Start of today in Bangladesh time
export function dayStart() {
  const bd = new Date(Date.now() + BD_OFFSET);
  return new Date(Date.UTC(bd.getUTCFullYear(), bd.getUTCMonth(), bd.getUTCDate()) - BD_OFFSET);
}
