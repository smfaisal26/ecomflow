import { db } from "./db";

const DEFAULTS = [
  { name: "Free", price: 0, durationDays: 30, orderLimit: 50, staffLimit: 1, smsBonus: 0, sort: 0, isDefault: true },
  { name: "Starter", price: 990, durationDays: 30, orderLimit: 1000, staffLimit: 3, smsBonus: 100, sort: 1 },
  { name: "Pro", price: 2490, durationDays: 30, orderLimit: 10000, staffLimit: 10, smsBonus: 500, sort: 2 },
];

export async function ensurePackages() {
  if ((await db.package.count()) === 0) for (const p of DEFAULTS) await db.package.create({ data: p });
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

export function monthStart() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
