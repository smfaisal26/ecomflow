import { db } from "@/lib/db";
import { listPackages } from "@/lib/plans";
import { savePackage } from "@/app/admin-actions";
import { Flash, tk } from "@/components/ui";
export const dynamic = "force-dynamic";

function PackageForm({ p }) {
  const v = p || { name: "", price: 0, durationDays: 30, orderLimit: 1000, staffLimit: 3, smsBonus: 0, features: "", sort: 0, active: true, isDefault: false };
  return (
    <form action={savePackage} className="card">
      {p && <input type="hidden" name="id" value={p.id} />}
      <h3>{p ? <>{p.name} {p.isDefault && <span className="badge r-NEW">ডিফল্ট</span>} {!p.active && <span className="badge">বন্ধ</span>}</> : "➕ নতুন প্যাকেজ"}</h3>
      <div className="grid g4">
        <div><label>নাম</label><input name="name" defaultValue={v.name} required /></div>
        <div><label>দাম (৳)</label><input name="price" type="number" min="0" defaultValue={v.price} /></div>
        <div><label>মেয়াদ (দিন)</label><input name="durationDays" type="number" min="1" defaultValue={v.durationDays} /></div>
        <div><label>মাসিক অর্ডার লিমিট</label><input name="orderLimit" type="number" min="0" defaultValue={v.orderLimit} /></div>
        <div><label>ইউজার লিমিট</label><input name="staffLimit" type="number" min="1" defaultValue={v.staffLimit} /></div>
        <div><label>ফ্রি SMS</label><input name="smsBonus" type="number" min="0" defaultValue={v.smsBonus} /></div>
        <div><label>ক্রম (sort)</label><input name="sort" type="number" defaultValue={v.sort} /></div>
      </div>
      <label>বাড়তি ফিচার (ঐচ্ছিক, সেলাররা দেখবে)</label><input name="features" defaultValue={v.features || ""} />
      <div className="row" style={{ marginTop: 8 }}>
        <label className="row" style={{ gap: 6, margin: 0 }}><input type="checkbox" name="active" defaultChecked={v.active} style={{ width: "auto" }} /> চালু (সেলাররা কিনতে পারবে)</label>
        <label className="row" style={{ gap: 6, margin: 0 }}><input type="checkbox" name="isDefault" defaultChecked={v.isDefault} style={{ width: "auto" }} /> ডিফল্ট (নতুন/মেয়াদ শেষ কোম্পানি এটা পাবে)</label>
        <button className="btn">{p ? "সেভ" : "তৈরি করুন"}</button>
      </div>
    </form>
  );
}

export default async function Packages({ searchParams }) {
  const sp = await searchParams;
  const pkgs = await listPackages({ all: true });
  const usage = await db.store.groupBy({ by: ["plan"], _count: true });
  const used = Object.fromEntries(usage.map((u) => [u.plan, u._count]));
  return (
    <>
      <div className="top"><h1>সাবস্ক্রিপশন প্যাকেজ</h1></div>
      <Flash sp={sp} />
      <p className="mute">{pkgs.map((p) => `${p.name}: ${used[p.id] || 0}টি কোম্পানি (${p.price ? tk(p.price) : "ফ্রি"})`).join(" · ")}</p>
      {pkgs.map((p) => <PackageForm key={p.id} p={p} />)}
      <PackageForm />
    </>
  );
}
