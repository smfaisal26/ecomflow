import { requireSuperAdmin } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { companyWhere, packageNames } from "@/lib/admin";
import { listPackages, isExpired } from "@/lib/plans";
import { createCompany } from "@/app/admin-actions";
import { Flash, dt } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function Companies({ searchParams }) {
  await requireSuperAdmin();
  const sp = await searchParams;
  const q = (sp.q || "").trim();
  const [stores, pkgs, names] = await Promise.all([
    db.store.findMany({
      where: { ...companyWhere, ...(q ? { OR: [{ name: { contains: q } }, { phone: { contains: q } }, { users: { some: { email: { contains: q } } } }] } : {}) },
      orderBy: { createdAt: "desc" },
      include: { users: { where: { role: "OWNER" }, take: 1 }, _count: { select: { orders: true } } },
    }),
    listPackages({ all: true }), packageNames(),
  ]);
  return (
    <>
      <div className="top"><h1>কোম্পানি</h1></div>
      <Flash sp={sp} />
      <form className="row" style={{ marginBottom: "1rem" }}>
        <input name="q" defaultValue={q} placeholder="নাম, ফোন বা ইমেইল" style={{ maxWidth: 320 }} /><button className="btn sec">খুঁজুন</button>
      </form>
      <div className="card">
        <table><thead><tr><th>কোম্পানি</th><th>মালিক</th><th>প্যাকেজ</th><th>মেয়াদ</th><th>SMS</th><th>অর্ডার</th><th>স্ট্যাটাস</th></tr></thead>
          <tbody>{stores.map((s) => (
            <tr key={s.id}>
              <td><Link href={`/admin/companies/${s.id}`}>{s.name}</Link><div className="mute">{s.phone}</div></td>
              <td>{s.users[0]?.name}<div className="mute">{s.users[0]?.email}</div></td>
              <td>{names[s.plan] || "Free"}</td>
              <td className="mute">{s.planExpiresAt ? <span style={isExpired(s) ? { color: "var(--bad)" } : {}}>{dt(s.planExpiresAt)}</span> : "-"}</td>
              <td>{s.smsBalance}</td><td>{s._count.orders}</td>
              <td>{s.active ? <span className="badge r-LOW">চালু</span> : <span className="badge r-HIGH">বন্ধ</span>}</td>
            </tr>
          ))}</tbody></table>
        {!stores.length && <p className="mute">কোনো কোম্পানি নেই।</p>}
      </div>
      <form action={createCompany} className="card" id="new" style={{ maxWidth: 720 }}>
        <h3>➕ নতুন কোম্পানি তৈরি</h3>
        <div className="grid g2">
          <div><label>কোম্পানি/দোকানের নাম *</label><input name="storeName" required /></div>
          <div><label>মোবাইল</label><input name="phone" /></div>
          <div><label>মালিকের নাম *</label><input name="ownerName" required /></div>
          <div><label>লগইন ইমেইল *</label><input name="email" type="email" required /></div>
          <div><label>পাসওয়ার্ড * (সেলারকে দেবেন)</label><input name="password" minLength={6} required autoComplete="new-password" /></div>
          <div><label>প্যাকেজ</label><select name="packageId">{pkgs.map((p) => <option key={p.id} value={p.id}>{p.name}{p.price ? ` (৳${p.price}/${p.durationDays} দিন)` : ""}</option>)}</select></div>
          <div><label>শুরুর SMS ব্যালেন্স</label><input name="smsBalance" type="number" min="0" defaultValue="0" /></div>
        </div>
        <p className="mute">পেইড প্যাকেজ দিলে আজ থেকে প্যাকেজের মেয়াদ শুরু হবে, আর প্যাকেজের ফ্রি SMS যোগ হবে।</p>
        <p><button className="btn">কোম্পানি তৈরি করুন</button></p>
      </form>
    </>
  );
}
