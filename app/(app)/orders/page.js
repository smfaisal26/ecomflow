import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { bulkAction } from "@/app/actions";
import { Status, Risk, RiskNumbers, Flash, tk, dt, STATUS_LABEL } from "@/components/ui";
import { COURIER_NAMES } from "@/lib/couriers";
import { riskNumbers } from "@/lib/fraud";
export const dynamic = "force-dynamic";
export default async function Orders({ searchParams }) {
  const sp = await searchParams;
  const u = await requireUser();
  const status = sp.status || "";
  const q = (sp.q || "").trim();
  const where = { storeId: u.storeId, ...(status ? { status } : {}),
    ...(q ? { OR: [{ phone: { contains: q } }, { customerName: { contains: q } }, ...(/^\d{1,9}$/.test(q) ? [{ orderNo: Number(q) }] : [])] } : {}) };
  const orders = await db.order.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 });
  const numbers = await riskNumbers(orders.map((o) => o.phone));
  const ret = `/orders?status=${status}&q=${encodeURIComponent(q)}`;
  return (
    <>
      <div className="top"><h1>অর্ডার</h1><Link className="btn" href="/orders/new">+ নতুন অর্ডার</Link></div>
      <Flash sp={sp} />
      <div className="tabs">
        <Link className={!status ? "on" : ""} href="/orders">সব</Link>
        {Object.entries(STATUS_LABEL).map(([k, v]) => <Link key={k} className={status === k ? "on" : ""} href={`/orders?status=${k}`}>{v}</Link>)}
      </div>
      <form className="row" style={{ marginBottom: "1rem" }}>
        <input type="hidden" name="status" value={status} />
        <input name="q" defaultValue={q} placeholder="ফোন, নাম বা অর্ডার নম্বর দিয়ে খুঁজুন" style={{ maxWidth: 360 }} />
        <button className="btn sec">খুঁজুন</button>
      </form>
      <form action={bulkAction} className="card">
        <input type="hidden" name="return" value={ret} />
        <div className="row" style={{ marginBottom: ".6rem" }}>
          <span className="mute">সিলেক্ট করা অর্ডারে:</span>
          <button className="btn sm ok" name="action" value="confirm">✓ কনফার্ম</button>
          <button className="btn sm" name="action" value="courier">🚚 কুরিয়ারে পাঠান ({COURIER_NAMES[u.store.defaultCourier]})</button>
          <button className="btn sm sec" name="action" value="sync">🔄 স্ট্যাটাস আপডেট</button>
          <button className="btn sm bad" name="action" value="cancel">✕ ক্যানসেল</button>
        </div>
        <table><thead><tr><th></th><th>#</th><th>কাস্টমার</th><th>পণ্য</th><th>মোট টাকা</th><th>COD</th><th>ঝুঁকি</th><th>স্ট্যাটাস</th><th>কুরিয়ার</th><th>সময়</th></tr></thead>
          <tbody>{orders.map((o) => (
            <tr key={o.id}>
              <td><input type="checkbox" name="ids" value={o.id} style={{ width: "auto" }} /></td>
              <td><Link href={`/orders/${o.id}`}>#{o.orderNo}</Link><div className="mute">{o.source}</div></td>
              <td>{o.customerName}<div className="mute">{o.phone}</div></td>
              <td className="mute">{o.items}</td><td><b>{tk(o.totalAmount)}</b></td><td>{tk(o.codAmount)}</td>
              <td><Risk r={o.riskLevel} /><RiskNumbers n={numbers[o.phone]} /></td><td><Status s={o.status} /></td>
              <td className="mute">{o.courier ? `${COURIER_NAMES[o.courier]} · ${o.courierStatus || ""}` : "-"}</td>
              <td className="mute">{dt(o.createdAt)}</td>
            </tr>
          ))}</tbody></table>
        {!orders.length && <p className="mute">কোনো অর্ডার পাওয়া যায়নি।</p>}
      </form>
    </>
  );
}
