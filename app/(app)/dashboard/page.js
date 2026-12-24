import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { storePackage, monthStart, dayStart } from "@/lib/plans";
import { Status, Risk, tk, dt } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function Dashboard() {
  const u = await requireUser();
  const sid = u.storeId;
  // Order value leaves out cancelled orders
  const orderValue = (from) => db.order.aggregate({
    where: { storeId: sid, status: { not: "CANCELLED" }, ...(from ? { createdAt: { gte: from } } : {}) },
    _sum: { totalAmount: true }, _count: true,
  });
  const [byStatus, today, month, all, monthCount, recent, smsCount] = await Promise.all([
    db.order.groupBy({ by: ["status"], where: { storeId: sid }, _count: true, _sum: { totalAmount: true } }),
    orderValue(dayStart()), orderValue(monthStart()), orderValue(),
    db.order.count({ where: { storeId: sid, createdAt: { gte: monthStart() } } }),
    db.order.findMany({ where: { storeId: sid }, orderBy: { createdAt: "desc" }, take: 8 }),
    db.smsLog.count({ where: { storeId: sid, createdAt: { gte: monthStart() } } }),
  ]);
  const c = Object.fromEntries(byStatus.map((x) => [x.status, x._count]));
  const v = Object.fromEntries(byStatus.map((x) => [x.status, x._sum.totalAmount || 0]));
  const delivered = c.DELIVERED || 0, returned = c.RETURNED || 0;
  const rate = delivered + returned ? Math.round((delivered / (delivered + returned)) * 100) : 0;
  const plan = await storePackage(u.store);
  return (
    <>
      <div className="top"><h1>ড্যাশবোর্ড</h1><Link className="btn" href="/orders/new">+ নতুন অর্ডার</Link></div>
      <div className="grid g3 wide1">
        {[["আজকের অর্ডার ভ্যালু", today, "indigo", "💰"], ["এই মাসের অর্ডার ভ্যালু", month, "teal", "📅"], ["সর্বমোট অর্ডার ভ্যালু", all, "pink", "🏆"]].map(([label, x, color, icon]) => (
          <div key={label} className={`card stat c solid s-${color}`}><div className="i">{icon}</div><div className="n">{tk(x._sum.totalAmount)}</div><div className="l">{label} · {x._count}টি অর্ডার (ক্যানসেল বাদে)</div></div>
        ))}
      </div>
      <div className="grid g4">
        <div className="card stat c t t-amber"><div className="i">⏳</div><div className="n">{(c.PENDING || 0) + (c.HOLD || 0)}</div><div className="l">কনফার্মের অপেক্ষায় · {tk((v.PENDING || 0) + (v.HOLD || 0))}</div></div>
        <div className="card stat c t t-violet"><div className="i">🚚</div><div className="n">{c.SHIPPED || 0}</div><div className="l">কুরিয়ারে আছে · {tk(v.SHIPPED)}</div></div>
        <div className="card stat c t t-green"><div className="i">✅</div><div className="n">{rate}%</div><div className="l">ডেলিভারি সাকসেস রেট</div></div>
        <div className="card stat c t t-lime"><div className="i">💵</div><div className="n">{tk(v.DELIVERED)}</div><div className="l">ডেলিভারড সেল</div></div>
      </div>
      <div className="grid g3 wide1">
        <div className="card stat c t t-sky"><div className="i">📦</div><div className="n">{monthCount} / {plan.orderLimit}</div><div className="l">এই মাসের অর্ডার ({plan.name} প্যাকেজ)</div></div>
        <div className="card stat c t t-red"><div className="i">⚠️</div><div className="n">{c.HOLD || 0}</div><div className="l">ঝুঁকিপূর্ণ বলে হোল্ডে · {tk(v.HOLD)}</div></div>
        <div className="card stat c t t-pink"><div className="i">💬</div><div className="n">{u.store.smsBalance}</div><div className="l">SMS ব্যালেন্স · এই মাসে পাঠানো {smsCount}</div></div>
      </div>
      <div className="card recent">
        <h3>সাম্প্রতিক অর্ডার</h3>
        <table><thead><tr><th>#</th><th>কাস্টমার</th><th>মোট টাকা</th><th>COD</th><th>ঝুঁকি</th><th>স্ট্যাটাস</th><th>সময়</th></tr></thead>
          <tbody>{recent.map((o) => (
            <tr key={o.id}><td><Link href={`/orders/${o.id}`}>#{o.orderNo}</Link></td><td>{o.customerName}<div className="mute">{o.phone}</div></td>
              <td><b>{tk(o.totalAmount)}</b></td><td>{tk(o.codAmount)}</td><td><Risk r={o.riskLevel} /></td><td><Status s={o.status} /></td><td className="mute">{dt(o.createdAt)}</td></tr>
          ))}</tbody></table>
        {!recent.length && <p className="mute">এখনো কোনো অর্ডার নেই। <Link href="/orders/new">প্রথম অর্ডার যোগ করুন</Link> অথবা সেটিংস থেকে API দিয়ে ওয়েবসাইট যুক্ত করুন।</p>}
      </div>
    </>
  );
}
