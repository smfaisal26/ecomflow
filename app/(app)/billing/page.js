import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { requestPayment } from "@/app/actions";
import { PLANS, activePlan } from "@/lib/plans";
import { Flash, tk, dt } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function Billing({ searchParams }) {
  const sp = await searchParams;
  const u = await requireUser();
  const cur = activePlan(u.store);
  const reqs = await db.paymentRequest.findMany({ where: { storeId: u.storeId }, orderBy: { createdAt: "desc" } });
  const bkash = process.env.PAYMENT_BKASH_NUMBER || "01XXXXXXXXX";
  return (
    <>
      <div className="top"><h1>প্ল্যান ও বিলিং</h1></div>
      <Flash sp={sp} />
      <p>বর্তমান প্ল্যান: <b>{PLANS[cur].name}</b>{u.store.planExpiresAt && cur !== "FREE" && <> · মেয়াদ: {dt(u.store.planExpiresAt)}</>}</p>
      <div className="price">
        {Object.entries(PLANS).map(([k, p]) => (
          <div key={k} className="card" style={k === cur ? { borderColor: "var(--brand)", borderWidth: 2 } : {}}>
            <h3>{p.name}</h3><div className="p">{p.price ? tk(p.price) : "ফ্রি"}<span className="mute">/মাস</span></div>
            <p>মাসে {p.orders.toLocaleString()} অর্ডার<br />Steadfast, Pathao, RedX<br />অটো SMS ও ফ্রড চেক<br />{p.staff} জন ইউজার</p>
          </div>
        ))}
      </div>
      <form action={requestPayment} className="card" style={{ maxWidth: 560 }}>
        <h3>আপগ্রেড করুন</h3>
        <p className="mute">bKash/Nagad-এ <b>{bkash}</b> নম্বরে Send Money করে নিচে ট্রানজেকশন আইডি দিন।</p>
        <div className="grid g3">
          <div><label>প্ল্যান</label><select name="plan"><option value="STARTER">Starter ({tk(PLANS.STARTER.price)})</option><option value="PRO">Pro ({tk(PLANS.PRO.price)})</option></select></div>
          <div><label>মাধ্যম</label><select name="method"><option>BKASH</option><option>NAGAD</option></select></div>
          <div><label>TrxID</label><input name="trxId" required /></div>
        </div>
        <p><button className="btn">রিকোয়েস্ট পাঠান</button></p>
      </form>
      {!!reqs.length && <div className="card"><h3>পেমেন্ট হিস্টরি</h3><table><tbody>{reqs.map((r) => (
        <tr key={r.id}><td>{dt(r.createdAt)}</td><td>{r.plan}</td><td>{tk(r.amount)}</td><td>{r.method} · {r.trxId}</td><td><span className="badge">{r.status}</span></td></tr>
      ))}</tbody></table></div>}
    </>
  );
}
