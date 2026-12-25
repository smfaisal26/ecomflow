import { storeFromRequest, json, cors } from "@/lib/apiauth";
import { createOrder } from "@/lib/orders";
import { db } from "@/lib/db";
export const dynamic = "force-dynamic";
export const OPTIONS = () => new Response(null, { headers: cors });

export async function POST(req) {
  const store = await storeFromRequest(req);
  if (!store) return json({ ok: false, error: "Invalid API key" }, 401);
  let body = {};
  const ct = req.headers.get("content-type") || "";
  if (ct.includes("application/json")) body = await req.json().catch(() => ({}));
  else body = Object.fromEntries(await req.formData());
  // accept common alternate field names (landing page / WooCommerce style)
  body.customerName ??= body.name;
  body.phone ??= body.mobile;
  body.totalAmount ??= body.total ?? body.amount;
  try {
    const o = await createOrder(store, body, body.source === "WEBSITE" ? "WEBSITE" : "API");
    return json({ ok: true, orderNo: o.orderNo, id: o.id, status: o.status, risk: o.riskLevel, eventId: o.eventId }, 201);
  } catch (e) {
    return json({ ok: false, error: e.message }, 400);
  }
}

export async function GET(req) {
  const store = await storeFromRequest(req);
  if (!store) return json({ ok: false, error: "Invalid API key" }, 401);
  const orders = await db.order.findMany({ where: { storeId: store.id }, orderBy: { createdAt: "desc" }, take: 50 });
  return json({ ok: true, orders });
}
