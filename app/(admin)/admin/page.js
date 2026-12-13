import { requireSuperAdmin } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { companyWhere, packageNames } from "@/lib/admin";
import { ensurePackages, monthStart } from "@/lib/plans";
import { tk, dt } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function AdminHome() {
  await requireSuperAdmin();
  await ensurePackages();
  const now = new Date();
  const [companies, paid, inactive, monthOrders, payPending, smsPending, revenue, smsRevenue, recent, names] = await Promise.all([
    db.store.count({ where: companyWhere }),
    db.store.count({ where: { ...companyWhere, planExpiresAt: { gt: now } } }),
    db.store.count({ where: { ...companyWhere, active: false } }),
    db.order.count({ where: { createdAt: { gte: monthStart() } } }),
    db.paymentRequest.count({ where: { status: "PENDING" } }),
    db.smsRequest.count({ where: { status: "PENDING" } }),
    db.paymentRequest.aggregate({ where: { status: "APPROVED", createdAt: { gte: monthStart() } }, _sum: { amount: true } }),
    db.smsRequest.aggregate({ where: { status: "APPROVED", createdAt: { gte: monthStart() } }, _sum: { amount: true } }),
    db.store.findMany({ where: companyWhere, orderBy: { createdAt: "desc" }, take: 6 }),
    packageNames(),
  ]);
  return (
    <>
      <div className="top"><h1>ওভারভিউ</h1><Link className="btn" href="/admin/companies#new">+ নতুন কোম্পানি</Link></div>
      <div className="grid g4">
        <div className="card stat"><div className="n">{companies}</div><div className="l">মোট কোম্পানি</div></div>
        <div className="card stat"><div className="n">{paid}</div><div className="l">পেইড (মেয়াদ আছে)</div></div>
        <div className="card stat"><div className="n">{tk((revenue._sum.amount || 0) + (smsRevenue._sum.amount || 0))}</div><div className="l">এই মাসের আয় (প্যাকেজ + SMS)</div></div>
        <div className="card stat"><div className="n">{monthOrders}</div><div className="l">এই মাসে মোট অর্ডার</div></div>
      </div>
      {(payPending > 0 || smsPending > 0) && (
        <div className="okmsg"><Link href="/admin/requests">🔔 {payPending}টি প্যাকেজ ও {smsPending}টি SMS রিকোয়েস্ট approve-এর অপেক্ষায় →</Link></div>
      )}
      {inactive > 0 && <p className="mute">{inactive}টি কোম্পানি বন্ধ (suspended) আছে।</p>}
      <div className="card"><h3>নতুন কোম্পানি</h3>
        <table><tbody>{recent.map((s) => (
          <tr key={s.id}><td><Link href={`/admin/companies/${s.id}`}>{s.name}</Link></td><td>{names[s.plan] || "Free"}</td><td>SMS {s.smsBalance}</td><td className="mute">{dt(s.createdAt)}</td></tr>
        ))}</tbody></table>
        {!recent.length && <p className="mute">এখনো কোনো কোম্পানি নেই।</p>}
      </div>
    </>
  );
}
