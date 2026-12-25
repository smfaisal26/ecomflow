// Call every 30-60 min from a cron job: GET /api/cron/sync?secret=CRON_SECRET
import { db } from "@/lib/db";
import { syncParcel } from "@/lib/couriers";
import { retryPurchases } from "@/lib/tracking";
export const dynamic = "force-dynamic";
export async function GET(req) {
  if (!process.env.CRON_SECRET || new URL(req.url).searchParams.get("secret") !== process.env.CRON_SECRET)
    return Response.json({ ok: false }, { status: 401 });
  const orders = await db.order.findMany({ where: { status: "SHIPPED", consignmentId: { not: null } }, include: { store: true }, take: 500 });
  let ok = 0, fail = 0;
  for (const o of orders) { try { await syncParcel(o.store, o); ok++; } catch { fail++; } }
  // Do not keep customers' courier history longer than needed
  await db.courierCheck.deleteMany({ where: { checkedAt: { lt: new Date(Date.now() - 30 * 86400000) } } });
  const tracking = await retryPurchases();
  return Response.json({ ok: true, synced: ok, failed: fail, tracking });
}
