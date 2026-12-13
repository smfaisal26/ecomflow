import { db } from "./db";
// Single settings row. Safe when several requests create it at the same time.
export async function getPlatform() {
  const found = await db.platformSetting.findUnique({ where: { id: "main" } });
  if (found) return found;
  try {
    return await db.platformSetting.create({ data: { id: "main", bkashNumber: process.env.PAYMENT_BKASH_NUMBER || null } });
  } catch {
    return db.platformSetting.findUnique({ where: { id: "main" } });
  }
}
