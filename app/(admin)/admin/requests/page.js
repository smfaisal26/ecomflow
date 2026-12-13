import { requireSuperAdmin } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { reviewPayment, reviewSmsRequest } from "@/app/admin-actions";
import { packageNames } from "@/lib/admin";
import { tk, dt } from "@/components/ui";
export const dynamic = "force-dynamic";
const Decide = ({ id, action }) => (
  <div className="row">
    <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="decision" value="approve" /><button className="btn sm ok">Approve</button></form>
    <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="decision" value="reject" /><button className="btn sm bad">Reject</button></form>
  </div>
);
export default async function Requests() {
  await requireSuperAdmin();
  const [smsPending, payPending, history, names] = await Promise.all([
    db.smsRequest.findMany({ where: { status: "PENDING" }, include: { store: true }, orderBy: { createdAt: "asc" } }),
    db.paymentRequest.findMany({ where: { status: "PENDING" }, include: { store: true }, orderBy: { createdAt: "asc" } }),
    db.smsRequest.findMany({ where: { status: { not: "PENDING" } }, include: { store: true }, orderBy: { createdAt: "desc" }, take: 15 }),
    packageNames(),
  ]);
  return (
    <>
      <div className="top"><h1>রিকোয়েস্ট</h1></div>
      <div className="card"><h3>💬 SMS ব্যালেন্স রিকোয়েস্ট</h3>
        <table><thead><tr><th>সময়</th><th>কোম্পানি</th><th>SMS</th><th>টাকা</th><th>পেমেন্ট</th><th></th></tr></thead>
          <tbody>{smsPending.map((r) => (
            <tr key={r.id}><td>{dt(r.createdAt)}</td><td><Link href={`/admin/companies/${r.storeId}`}>{r.store.name}</Link><div className="mute">বর্তমান ব্যালেন্স {r.store.smsBalance}</div></td>
              <td><b>{r.smsCount}</b></td><td>{tk(r.amount)}</td><td>{r.method} · <code>{r.trxId}</code></td><td><Decide id={r.id} action={reviewSmsRequest} /></td></tr>
          ))}</tbody></table>
        {!smsPending.length && <p className="mute">কোনো পেন্ডিং SMS রিকোয়েস্ট নেই।</p>}
      </div>
      <div className="card"><h3>📦 প্যাকেজ (সাবস্ক্রিপশন) রিকোয়েস্ট</h3>
        <table><thead><tr><th>সময়</th><th>কোম্পানি</th><th>প্যাকেজ</th><th>টাকা</th><th>পেমেন্ট</th><th></th></tr></thead>
          <tbody>{payPending.map((r) => (
            <tr key={r.id}><td>{dt(r.createdAt)}</td><td><Link href={`/admin/companies/${r.storeId}`}>{r.store.name}</Link></td>
              <td>{names[r.plan] || "-"}</td><td>{tk(r.amount)}</td><td>{r.method} · <code>{r.trxId}</code></td><td><Decide id={r.id} action={reviewPayment} /></td></tr>
          ))}</tbody></table>
        {!payPending.length && <p className="mute">কোনো পেন্ডিং প্যাকেজ রিকোয়েস্ট নেই।</p>}
      </div>
      {history.length > 0 && <div className="card"><h3>সাম্প্রতিক SMS রিকোয়েস্ট</h3><table><tbody>{history.map((r) => (
        <tr key={r.id}><td>{dt(r.createdAt)}</td><td>{r.store.name}</td><td>{r.smsCount}টি</td><td>{tk(r.amount)}</td><td><span className="badge">{r.status}</span></td></tr>
      ))}</tbody></table></div>}
    </>
  );
}
