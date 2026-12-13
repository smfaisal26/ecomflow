import { requireSuperAdmin } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { listPackages, monthStart } from "@/lib/plans";
import { updateCompany, adjustSmsBalance, resetUserPassword } from "@/app/admin-actions";
import { Flash, tk, dt } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function Company({ params, searchParams }) {
  await requireSuperAdmin();
  const { id } = await params; const sp = await searchParams;
  const s = await db.store.findUnique({ where: { id }, include: { users: { orderBy: { createdAt: "asc" } } } });
  if (!s || s.users.some((u) => u.isSuperAdmin)) notFound();
  const [pkgs, orders, monthOrders, smsSent, pays, smsReqs] = await Promise.all([
    listPackages({ all: true }),
    db.order.count({ where: { storeId: id } }),
    db.order.count({ where: { storeId: id, createdAt: { gte: monthStart() } } }),
    db.smsLog.count({ where: { storeId: id, status: "SENT" } }),
    db.paymentRequest.findMany({ where: { storeId: id }, orderBy: { createdAt: "desc" }, take: 10 }),
    db.smsRequest.findMany({ where: { storeId: id }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  const names = Object.fromEntries(pkgs.map((p) => [p.id, p.name]));
  const exp = s.planExpiresAt ? new Date(new Date(s.planExpiresAt).getTime() + 6 * 3600 * 1000).toISOString().slice(0, 10) : "";
  return (
    <>
      <div className="top"><h1>{s.name} {s.active ? <span className="badge r-LOW">চালু</span> : <span className="badge r-HIGH">বন্ধ</span>}</h1><Link href="/admin/companies" className="btn sec">← সব কোম্পানি</Link></div>
      <Flash sp={sp} />
      <div className="grid g4">
        <div className="card stat"><div className="n">{orders}</div><div className="l">মোট অর্ডার</div></div>
        <div className="card stat"><div className="n">{monthOrders}</div><div className="l">এই মাসে</div></div>
        <div className="card stat"><div className="n">{s.smsBalance}</div><div className="l">SMS ব্যালেন্স</div></div>
        <div className="card stat"><div className="n">{smsSent}</div><div className="l">মোট SMS পাঠানো</div></div>
      </div>
      <div className="grid g2">
        <form action={updateCompany} className="card">
          <input type="hidden" name="id" value={s.id} />
          <h3>কোম্পানি ও প্যাকেজ</h3>
          <label>নাম</label><input name="name" defaultValue={s.name} />
          <label>মোবাইল</label><input name="phone" defaultValue={s.phone || ""} />
          <label>প্যাকেজ</label>
          <select name="packageId" defaultValue={names[s.plan] ? s.plan : ""}>
            <option value="">ডিফল্ট (ফ্রি)</option>
            {pkgs.map((p) => <option key={p.id} value={p.id}>{p.name}{p.price ? ` (৳${p.price})` : ""}</option>)}
          </select>
          <label>মেয়াদ শেষ (খালি = মেয়াদ নেই)</label><input name="planExpiresAt" type="date" defaultValue={exp} />
          <label className="row" style={{ gap: 8 }}><input type="checkbox" name="active" defaultChecked={s.active} style={{ width: "auto" }} /> অ্যাকাউন্ট চালু</label>
          <p><button className="btn">সেভ</button></p>
        </form>
        <div>
          <form action={adjustSmsBalance} className="card">
            <input type="hidden" name="id" value={s.id} />
            <h3>SMS ব্যালেন্স যোগ/কমান</h3>
            <div className="row"><input name="delta" type="number" placeholder="যেমন 500 বা -100" style={{ maxWidth: 200 }} /><button className="btn">আপডেট</button></div>
          </form>
          <div className="card">
            <h3>ইউজার</h3>
            <table><tbody>{s.users.map((u) => (
              <tr key={u.id}><td>{u.name}<div className="mute">{u.email} · {u.role}</div></td>
                <td><form action={resetUserPassword} className="row"><input type="hidden" name="storeId" value={s.id} /><input type="hidden" name="userId" value={u.id} />
                  <input name="password" placeholder="নতুন পাসওয়ার্ড" minLength={6} autoComplete="new-password" style={{ maxWidth: 150 }} /><button className="btn sm sec">বদলান</button></form></td></tr>
            ))}</tbody></table>
          </div>
        </div>
      </div>
      {(pays.length > 0 || smsReqs.length > 0) && (
        <div className="card"><h3>পেমেন্ট হিস্টরি</h3><table><tbody>
          {pays.map((r) => <tr key={r.id}><td>{dt(r.createdAt)}</td><td>প্যাকেজ: {names[r.plan] || "-"}</td><td>{tk(r.amount)}</td><td>{r.method} · {r.trxId}</td><td><span className="badge">{r.status}</span></td></tr>)}
          {smsReqs.map((r) => <tr key={r.id}><td>{dt(r.createdAt)}</td><td>SMS {r.smsCount}টি</td><td>{tk(r.amount)}</td><td>{r.method} · {r.trxId}</td><td><span className="badge">{r.status}</span></td></tr>)}
        </tbody></table></div>
      )}
    </>
  );
}
