import { db } from "./db";
import { storePackage, monthStart } from "./plans";
import { normalizePhone, isValidBdPhone } from "./phone";
import { fraudCheck } from "./fraud";
import { notifyOrder } from "./sms";
import { orderTracking, trackPurchase } from "./tracking";

export async function createOrder(store, input, source = "MANUAL") {
  const phone = normalizePhone(input.phone);
  if (!isValidBdPhone(phone)) throw new Error("সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)");
  if (!input.customerName || !input.address) throw new Error("নাম ও ঠিকানা দিতে হবে");
  const totalAmount = Number(input.totalAmount || 0);
  const codAmount = input.codAmount === undefined || input.codAmount === null || input.codAmount === "" ? totalAmount : Number(input.codAmount);
  if (!Number.isFinite(totalAmount) || !Number.isFinite(codAmount) || totalAmount < 0 || codAmount < 0) throw new Error("টাকার পরিমাণ সঠিক নয়");

  if (!store.active) throw new Error("এই অ্যাকাউন্ট সাময়িকভাবে বন্ধ আছে। অ্যাডমিনের সাথে যোগাযোগ করুন।");
  const pkg = await storePackage(store);
  const used = await db.order.count({ where: { storeId: store.id, createdAt: { gte: monthStart() } } });
  if (used >= pkg.orderLimit) throw new Error(`এই মাসের অর্ডার লিমিট (${pkg.orderLimit}) শেষ। প্যাকেজ আপগ্রেড করুন।`);

  const risk = await fraudCheck(phone, { storeId: store.id });
  const s = await db.store.update({ where: { id: store.id }, data: { orderSeq: { increment: 1 } } });
  const order = await db.order.create({
    data: {
      storeId: store.id, orderNo: s.orderSeq, customerName: String(input.customerName).trim(), phone,
      address: String(input.address).trim(), items: String(input.items || "").trim(),
      totalAmount, codAmount, note: input.note ? String(input.note).trim() : null, source,
      riskLevel: risk.level, status: risk.level === "HIGH" && store.autoHoldRisky ? "HOLD" : "PENDING",
      ...(source === "MANUAL" || input.track === false ? {} : orderTracking(input)),
    },
  });
  await notifyOrder(store, order, "placed");
  trackPurchase(store, order, "PLACED");
  return order;
}
