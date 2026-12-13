import { db } from "./db";
export async function getPlatform() {
  return (await db.platformSetting.findUnique({ where: { id: "main" } })) || db.platformSetting.create({ data: { id: "main", bkashNumber: process.env.PAYMENT_BKASH_NUMBER || null } });
}
