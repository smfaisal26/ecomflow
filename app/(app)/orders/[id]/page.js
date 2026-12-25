import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { fraudCheck } from "@/lib/fraud";
import { COURIER_NAMES } from "@/lib/couriers";
import { setStatus, sendToCourier, syncOrder } from "@/app/actions";
import { Status, Risk, Flash, tk, dt } from "@/components/ui";
import { CAPI_LABEL } from "@/lib/tracking";
import FraudCard from "@/components/FraudCard";
export const dynamic = "force-dynamic";
export default async function OrderPage({ params, searchParams }) {
  const { id } = await params; const sp = await searchParams;
  const u = await requireUser();
  const o = await db.order.findFirst({ where: { id, storeId: u.storeId }, include: { smsLogs: { orderBy: { createdAt: "desc" } } } });
  if (!o) notFound();
  const risk = await fraudCheck(o.phone, { excludeOrderId: o.id });
  const St = ({ s, label, cls = "sec" }) => (
    <form action={setStatus}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="status" value={s} /><button className={`btn sm ${cls}`}>{label}</button></form>
  );
  return (
    <>
      <div className="top">
        <h1>অর্ডার #{o.orderNo} <Status s={o.status} /> <Risk r={o.riskLevel} /></h1>
        <Link href="/orders" className="btn sec">← সব অর্ডার</Link>
      </div>
      <Flash sp={sp} />
      <div className="grid g2">
        <div className="card">
          <h3>কাস্টমার</h3>
          <p><b>{o.customerName}</b><br />📞 {o.phone}<br />📍 {o.address}</p>
          <p>পণ্য: {o.items || "-"}<br />মোট: {tk(o.totalAmount)} · COD: <b>{tk(o.codAmount)}</b></p>
          {o.note && <p className="mute">নোট: {o.note}</p>}
          <p className="mute">সোর্স: {o.source} · {dt(o.createdAt)}</p>
          {o.capiStatus && <p className="mute">Meta Purchase ইভেন্ট: <b>{CAPI_LABEL[o.capiStatus]}</b>{o.capiError && ` (${o.capiError})`}</p>}
          <div className="row">
            {["PENDING", "HOLD"].includes(o.status) && <St s="CONFIRMED" label="✓ কনফার্ম" cls="ok" />}
            {o.status === "PENDING" && <St s="HOLD" label="হোল্ড" />}
            {!["SHIPPED", "DELIVERED", "CANCELLED"].includes(o.status) && <St s="CANCELLED" label="✕ ক্যানসেল" cls="bad" />}
            {o.status === "SHIPPED" && <><St s="DELIVERED" label="ডেলিভারড (ম্যানুয়াল)" /><St s="RETURNED" label="রিটার্ন (ম্যানুয়াল)" /></>}
            {o.status === "CANCELLED" && <St s="PENDING" label="আবার পেন্ডিং" />}
          </div>
        </div>
        <div className="card">
          <h3>কুরিয়ার</h3>
          {o.consignmentId ? (
            <>
              <p>{COURIER_NAMES[o.courier]}<br />Consignment: <code>{o.consignmentId}</code><br />Tracking: <code>{o.trackingCode}</code><br />কুরিয়ার স্ট্যাটাস: <b>{o.courierStatus}</b></p>
              <form action={syncOrder}><input type="hidden" name="id" value={o.id} /><button className="btn sec sm">🔄 স্ট্যাটাস আপডেট</button></form>
            </>
          ) : o.status === "CONFIRMED" ? (
            <form action={sendToCourier} className="row">
              <input type="hidden" name="id" value={o.id} />
              <select name="courier" defaultValue={u.store.defaultCourier} style={{ maxWidth: 200 }}>
                {Object.entries(COURIER_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <button className="btn">🚚 পার্সেল বুক করুন</button>
            </form>
          ) : <p className="mute">কুরিয়ারে পাঠাতে আগে অর্ডার কনফার্ম করুন।</p>}
          {o.courierError && <p className="err" style={{ marginTop: 10 }}>শেষ এরর: {o.courierError}</p>}
        </div>
      </div>
      <FraudCard r={risk} />
      <div className="card">
        <h3>SMS লগ</h3>
        <table><tbody>{o.smsLogs.map((s) => (
          <tr key={s.id}><td className="mute" style={{ width: 120 }}>{dt(s.createdAt)}</td><td>{s.message}</td><td><span className="badge">{s.status}</span></td></tr>
        ))}</tbody></table>
        {!o.smsLogs.length && <p className="mute">কোনো SMS পাঠানো হয়নি।</p>}
      </div>
    </>
  );
}
