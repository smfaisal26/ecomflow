import { db } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { reviewPayment } from "@/app/actions";
import { tk, dt } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function Admin() {
  await requireSuperAdmin();
  const [stores, pending, orderCount] = await Promise.all([
    db.store.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { orders: true, users: true } } } }),
    db.paymentRequest.findMany({ where: { status: "PENDING" }, include: { store: true }, orderBy: { createdAt: "asc" } }),
    db.order.count(),
  ]);
  const mrr = stores.filter((s) => s.plan !== "FREE" && s.planExpiresAt > new Date()).length;
  return (
    <>
      <div className="top"><h1>সুপার অ্যাডমিন</h1></div>
      <div className="grid g3">
        <div className="card stat"><div className="n">{stores.length}</div><div className="l">মোট সেলার</div></div>
        <div className="card stat"><div className="n">{mrr}</div><div className="l">পেইড সেলার</div></div>
        <div className="card stat"><div className="n">{orderCount}</div><div className="l">মোট অর্ডার</div></div>
      </div>
      <div className="card"><h3>পেন্ডিং পেমেন্ট</h3>
        <table><tbody>{pending.map((p) => (
          <tr key={p.id}><td>{dt(p.createdAt)}</td><td>{p.store.name}</td><td>{p.plan} · {tk(p.amount)}</td><td>{p.method} · <code>{p.trxId}</code></td>
            <td><form action={reviewPayment} className="row"><input type="hidden" name="id" value={p.id} />
              <button className="btn sm ok" name="decision" value="approve">Approve</button><button className="btn sm bad" name="decision" value="reject">Reject</button></form></td></tr>
        ))}</tbody></table>
        {!pending.length && <p className="mute">কোনো পেন্ডিং পেমেন্ট নেই।</p>}
      </div>
      <div className="card"><h3>সেলার</h3>
        <table><thead><tr><th>দোকান</th><th>প্ল্যান</th><th>মেয়াদ</th><th>অর্ডার</th><th>ইউজার</th><th>যোগদান</th></tr></thead>
          <tbody>{stores.map((s) => (
            <tr key={s.id}><td>{s.name}<div className="mute">{s.phone}</div></td><td>{s.plan}</td><td className="mute">{s.planExpiresAt ? dt(s.planExpiresAt) : "-"}</td>
              <td>{s._count.orders}</td><td>{s._count.users}</td><td className="mute">{dt(s.createdAt)}</td></tr>
          ))}</tbody></table>
      </div>
    </>
  );
}
