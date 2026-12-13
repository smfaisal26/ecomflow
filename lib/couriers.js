import { db } from "./db";

// Map each courier's raw status to our order status
// Steadfast: delivered / partial_delivered / cancelled, Pathao: "Delivered" / "Partial Delivery" / "Return",
// RedX: delivered / agent-returning / returned
function mapStatus(raw) {
  const s = String(raw || "").toLowerCase().replace(/[\s-]+/g, "_");
  if (/return|cancel/.test(s)) return "RETURNED";
  if (/(^|_)delivered|partial_deliver|delivery_completed/.test(s) && !/fail/.test(s)) return "DELIVERED";
  return null;
}

/* ---------- TEST (sandbox) ---------- */
const test = {
  async create(store, o) {
    const id = "T" + Date.now().toString().slice(-8);
    return { consignmentId: id, trackingCode: "TRK" + id, courierStatus: "in_review" };
  },
  async status(store, o) {
    const flow = ["in_review", "pending", "in_transit", "delivered"];
    const i = flow.indexOf(o.courierStatus);
    return { courierStatus: flow[Math.min(i + 1, flow.length - 1)] };
  },
};

/* ---------- STEADFAST ---------- */
const SF = "https://portal.packzy.com/api/v1";
const sfHeaders = (s) => ({ "Api-Key": s.steadfastKey, "Secret-Key": s.steadfastSecret, "Content-Type": "application/json" });
const steadfast = {
  async create(store, o) {
    if (!store.steadfastKey) throw new Error("Steadfast API key সেটিংসে দেওয়া হয়নি");
    const r = await fetch(`${SF}/create_order`, {
      method: "POST", headers: sfHeaders(store),
      body: JSON.stringify({
        invoice: `${o.orderNo}-${o.id.slice(-4)}`, recipient_name: o.customerName,
        recipient_phone: o.phone, recipient_address: o.address, cod_amount: o.codAmount, note: o.note || "",
      }),
    });
    const j = await r.json();
    if (j.status !== 200 || !j.consignment) throw new Error(j.message || JSON.stringify(j.errors || j));
    return { consignmentId: String(j.consignment.consignment_id), trackingCode: j.consignment.tracking_code, courierStatus: j.consignment.status };
  },
  async status(store, o) {
    const r = await fetch(`${SF}/status_by_cid/${o.consignmentId}`, { headers: sfHeaders(store) });
    const j = await r.json();
    return { courierStatus: j.delivery_status };
  },
};

/* ---------- PATHAO ---------- */
const PT = "https://api-hermes.pathao.com";
async function pathaoToken(store) {
  if (store.pathaoToken && store.pathaoTokenExp && new Date(store.pathaoTokenExp) > new Date()) return store.pathaoToken;
  if (!store.pathaoClientId) throw new Error("Pathao credentials সেটিংসে দেওয়া হয়নি");
  const r = await fetch(`${PT}/aladdin/api/v1/issue-token`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: store.pathaoClientId, client_secret: store.pathaoClientSecret,
      grant_type: "password", username: store.pathaoUsername, password: store.pathaoPassword,
    }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error("Pathao login failed: " + (j.message || ""));
  await db.store.update({
    where: { id: store.id },
    data: { pathaoToken: j.access_token, pathaoTokenExp: new Date(Date.now() + Math.max(600, (Number(j.expires_in) || 86400) - 3600) * 1000) },
  });
  return j.access_token;
}
const pathao = {
  async create(store, o) {
    const token = await pathaoToken(store);
    const r = await fetch(`${PT}/aladdin/api/v1/orders`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        store_id: Number(store.pathaoStoreId), merchant_order_id: String(o.orderNo),
        recipient_name: o.customerName, recipient_phone: o.phone, recipient_address: o.address,
        delivery_type: 48, item_type: 2, item_quantity: 1, item_weight: 0.5,
        amount_to_collect: Math.round(o.codAmount), item_description: o.items, special_instruction: o.note || "",
      }),
    });
    const j = await r.json();
    if (!j.data?.consignment_id) throw new Error(j.message || JSON.stringify(j.errors || j));
    return { consignmentId: j.data.consignment_id, trackingCode: j.data.consignment_id, courierStatus: j.data.order_status };
  },
  async status(store, o) {
    const token = await pathaoToken(store);
    const r = await fetch(`${PT}/aladdin/api/v1/orders/${o.consignmentId}/info`, { headers: { Authorization: `Bearer ${token}` } });
    const j = await r.json();
    return { courierStatus: j.data?.order_status };
  },
};

/* ---------- REDX ---------- */
const RX = "https://openapi.redx.com.bd/v1.0.0-beta";
const redx = {
  async create(store, o) {
    if (!store.redxToken) throw new Error("RedX token সেটিংসে দেওয়া হয়নি");
    const r = await fetch(`${RX}/parcel`, {
      method: "POST", headers: { "API-ACCESS-TOKEN": `Bearer ${store.redxToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_name: o.customerName, customer_phone: o.phone, customer_address: o.address,
        delivery_area: store.redxAreaName, delivery_area_id: Number(store.redxAreaId),
        merchant_invoice_id: String(o.orderNo), cash_collection_amount: String(o.codAmount),
        parcel_weight: 500, value: String(o.totalAmount), instruction: o.note || "",
      }),
    });
    const j = await r.json();
    if (!j.tracking_id) throw new Error(j.message || JSON.stringify(j));
    return { consignmentId: j.tracking_id, trackingCode: j.tracking_id, courierStatus: "pickup-pending" };
  },
  async status(store, o) {
    const r = await fetch(`${RX}/parcel/info/${o.consignmentId}`, { headers: { "API-ACCESS-TOKEN": `Bearer ${store.redxToken}` } });
    const j = await r.json();
    return { courierStatus: j.parcel?.status };
  },
};

export const COURIERS = { TEST: test, STEADFAST: steadfast, PATHAO: pathao, REDX: redx };
export const COURIER_NAMES = { TEST: "Test (Sandbox)", STEADFAST: "Steadfast", PATHAO: "Pathao", REDX: "RedX" };

export async function bookParcel(store, order, courierKey) {
  const key = courierKey || store.defaultCourier;
  if (!COURIERS[key]) throw new Error("অজানা কুরিয়ার: " + key);
  // Never book the same order twice (double click, bulk + single at the same time)
  const fresh = await db.order.findUnique({ where: { id: order.id } });
  if (!fresh || fresh.consignmentId) throw new Error("এই অর্ডার আগেই কুরিয়ারে বুক করা হয়েছে");
  if (fresh.status !== "CONFIRMED") throw new Error("শুধু কনফার্মড অর্ডার কুরিয়ারে পাঠানো যায়");
  try {
    const res = await COURIERS[key].create(store, order);
    return db.order.update({
      where: { id: order.id },
      data: { ...res, courier: key, status: "SHIPPED", courierError: null },
    });
  } catch (e) {
    await db.order.update({ where: { id: order.id }, data: { courierError: String(e.message || e).slice(0, 300) } });
    throw e;
  }
}

export async function syncParcel(store, order) {
  if (!order.courier || !order.consignmentId || !COURIERS[order.courier]) return order;
  const { courierStatus } = await COURIERS[order.courier].status(store, order);
  const mapped = mapStatus(courierStatus);
  return db.order.update({
    where: { id: order.id },
    data: { courierStatus: courierStatus || order.courierStatus, ...(mapped ? { status: mapped } : {}) },
  });
}
