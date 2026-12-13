import { db } from "./db";
import { activePlan, monthStart, PLANS } from "./plans";
import { normalizePhone, isValidBdPhone } from "./phone";
import { fraudCheck } from "./fraud";
import { notifyOrder } from "./sms";

export async function createOrder(store, input, source = "MANUAL") {
  const phone = normalizePhone(input.phone);
  if (!isValidBdPhone(phone)) throw new Error("সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)");
  if (!input.customerName || !input.address) throw new Error("নাম ও ঠিকানা দিতে হবে");
  const totalAmount = Number(input.totalAmount || 0);
  const codAmount = input.codAmount === undefined || input.codAmount === "" ? totalAmount : Number(input.codAmount);

  const plan = PLANS[activePlan(store)];
  const used = await db.order.count({ where: { storeId: store.id, createdAt: { gte: monthStart() } } });
  if (used >= plan.orders) throw new Error(`এই মাসের অর্ডার লিমিট (${plan.orders}) শেষ। প্ল্যান আপগ্রেড করুন।`);

  const risk = await fraudCheck(phone);
  const s = await db.store.update({ where: { id: store.id }, data: { orderSeq: { increment: 1 } } });
  const order = await db.order.create({
    data: {
      storeId: store.id, orderNo: s.orderSeq, customerName: String(input.customerName).trim(), phone,
      address: String(input.address).trim(), items: String(input.items || "").trim(),
      totalAmount, codAmount, note: input.note || null, source,
      riskLevel: risk.level, status: risk.level === "HIGH" && store.autoHoldRisky ? "HOLD" : "PENDING",
    },
  });
  await notifyOrder(store, order, "placed");
  return order;
}
