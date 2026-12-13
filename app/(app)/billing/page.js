import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { requestPayment, requestSms } from "@/app/actions";
import { listPackages, storePackage, isExpired } from "@/lib/plans";
import { getPlatform } from "@/lib/platform";
import { Flash, tk, dt } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function Billing({ searchParams }) {
  const sp = await searchParams;
  const u = await requireUser();
  const [cur, pkgs, platform, pays, smsReqs] = await Promise.all([
    storePackage(u.store), listPackages(), getPlatform(),
    db.paymentRequest.findMany({ where: { storeId: u.storeId }, orderBy: { createdAt: "desc" }, take: 20 }),
    db.smsRequest.findMany({ where: { storeId: u.storeId }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const names = Object.fromEntries(pkgs.map((p) => [p.id, p.name]));
  const payTo = [platform.bkashNumber && `bKash: ${platform.bkashNumber}`, platform.nagadNumber && `Nagad: ${platform.nagadNumber}`].filter(Boolean).join(" · ") || "অ্যাডমিনের কাছ থেকে নম্বর নিন";
  const paid = pkgs.filter((p) => p.price > 0);
  return (
    <>
      <div className="top"><h1>প্যাকেজ ও SMS</h1></div>
      <Flash sp={sp} />
      <div className="grid g2">
        <div className="card stat"><div className="n">{cur.name}</div><div className="l">বর্তমান প্যাকেজ{u.store.planExpiresAt && !isExpired(u.store) && cur.price > 0 ? ` · মেয়াদ ${dt(u.store.planExpiresAt)}` : ""}</div></div>
        <div className="card stat"><div className="n">{u.store.smsBalance}</div><div className="l">SMS ব্যালেন্স · প্রতি SMS {tk(platform.smsRate)}</div></div>
      </div>
      <div className="price">
        {pkgs.map((p) => (
          <div key={p.id} className="card" style={p.id === cur.id ? { borderColor: "var(--brand)", borderWidth: 2 } : {}}>
            <h3>{p.name}</h3><div className="p">{p.price ? tk(p.price) : "ফ্রি"}<span className="mute">/{p.durationDays} দিন</span></div>
            <p>মাসে {p.orderLimit.toLocaleString()} অর্ডার · {p.staffLimit} জন ইউজার{p.smsBonus ? <><br />{p.smsBonus}টি SMS ফ্রি</> : null}</p>
            {p.features && <p className="mute">{p.features}</p>}
          </div>
        ))}
      </div>
      <p className="mute">টাকা পাঠানোর নম্বর (Send Money): <b>{payTo}</b></p>
      <div className="grid g2">
        {paid.length > 0 && (
          <form action={requestPayment} className="card">
            <h3>প্যাকেজ কিনুন / রিনিউ</h3>
            <label>প্যাকেজ</label><select name="packageId">{paid.map((p) => <option key={p.id} value={p.id}>{p.name} ({tk(p.price)})</option>)}</select>
            <div className="grid g2">
              <div><label>মাধ্যম</label><select name="method"><option>BKASH</option><option>NAGAD</option></select></div>
              <div><label>TrxID</label><input name="trxId" required /></div>
            </div>
            <p><button className="btn">রিকোয়েস্ট পাঠান</button></p>
          </form>
        )}
        <form action={requestSms} className="card">
          <h3>SMS কিনুন</h3>
          <label>কয়টি SMS (কমপক্ষে ১০০)</label><input name="smsCount" type="number" min="100" step="100" defaultValue="1000" required />
          <p className="mute">দাম: SMS সংখ্যা × {tk(platform.smsRate)}। যেমন ১০০০টি = {tk(Math.ceil(1000 * platform.smsRate))}</p>
          <div className="grid g2">
            <div><label>মাধ্যম</label><select name="method"><option>BKASH</option><option>NAGAD</option></select></div>
            <div><label>TrxID</label><input name="trxId" required /></div>
          </div>
          <p><button className="btn">রিকোয়েস্ট পাঠান</button></p>
        </form>
      </div>
      {(pays.length > 0 || smsReqs.length > 0) && (
        <div className="card"><h3>রিকোয়েস্ট হিস্টরি</h3>
          <table><tbody>
            {pays.map((r) => <tr key={r.id}><td>{dt(r.createdAt)}</td><td>প্যাকেজ: {names[r.plan] || "-"}</td><td>{tk(r.amount)}</td><td>{r.method} · {r.trxId}</td><td><span className="badge">{r.status}</span></td></tr>)}
            {smsReqs.map((r) => <tr key={r.id}><td>{dt(r.createdAt)}</td><td>SMS: {r.smsCount}টি</td><td>{tk(r.amount)}</td><td>{r.method} · {r.trxId}</td><td><span className="badge">{r.status}</span></td></tr>)}
          </tbody></table>
        </div>
      )}
    </>
  );
}
