import { requireSuperAdmin } from "@/lib/auth";
import { getPlatform } from "@/lib/platform";
import { FRAUD_COURIERS } from "@/lib/courier-fraud";
import { saveFraudApi, testFraudApi } from "@/app/admin-actions";
import { Flash } from "@/components/ui";
export const dynamic = "force-dynamic";

const Secret = ({ name, label, saved }) => (
  <div><label>{label}</label><input name={name} type="password" placeholder={saved ? "সেভ করা আছে (বদলাতে নতুনটা লিখুন)" : ""} autoComplete="new-password" /></div>
);

export default async function AdminFraud({ searchParams }) {
  await requireSuperAdmin();
  const sp = await searchParams;
  const p = await getPlatform();
  const Head = ({ id, name }) => (
    <label className="row" style={{ gap: 8, marginTop: 18 }}>
      <input type="checkbox" name={name} defaultChecked={p[name]} style={{ width: "auto" }} /> <b>{FRAUD_COURIERS[id].name}</b>
      <span className={`badge ${FRAUD_COURIERS[id].ready(p) ? "r-LOW" : ""}`}>{FRAUD_COURIERS[id].ready(p) ? "চালু" : "বন্ধ"}</span>
    </label>
  );
  return (
    <>
      <div className="top"><h1>ফ্রড চেকের কুরিয়ার API</h1></div>
      <Flash sp={sp} />
      <form action={saveFraudApi} className="card" style={{ maxWidth: 760 }}>
        <h3>🛡️ সব কোম্পানির জন্য একটাই সেটিংস</h3>
        <p className="mute">এখানে আপনার নিজের কুরিয়ার অ্যাকাউন্ট একবার বসালে সব কোম্পানির ফ্রড চেক ও নতুন অর্ডারে কাস্টমারের কুরিয়ার রেকর্ড দেখাবে। কোম্পানিগুলো এই key দেখতে পাবে না। পার্সেল বুকিং এখান থেকে হয় না, সেটা প্রতিটি কোম্পানির নিজের অ্যাকাউন্টে।</p>
        <Head id="STEADFAST" name="fraudSteadfastOn" />
        <div className="grid g2">
          <Secret name="fraudSteadfastKey" label="API Key" saved={p.fraudSteadfastKey} />
          <Secret name="fraudSteadfastSecret" label="Secret Key" saved={p.fraudSteadfastSecret} />
        </div>
        <Head id="PATHAO" name="fraudPathaoOn" />
        <div className="grid g2">
          <div><label>Merchant ইমেইল</label><input name="fraudPathaoUser" defaultValue={p.fraudPathaoUser || ""} autoComplete="off" /></div>
          <Secret name="fraudPathaoPass" label="Merchant পাসওয়ার্ড" saved={p.fraudPathaoPass} />
        </div>
        <Head id="REDX" name="fraudRedxOn" />
        <div className="grid g2">
          <div><label>Merchant মোবাইল</label><input name="fraudRedxPhone" defaultValue={p.fraudRedxPhone || ""} placeholder="01XXXXXXXXX" autoComplete="off" /></div>
          <Secret name="fraudRedxPass" label="Merchant পাসওয়ার্ড" saved={p.fraudRedxPass} />
        </div>
        <p className="mute">Pathao ও RedX-এর আলাদা ফ্রড API নেই, তাই তাদের মার্চেন্ট প্যানেলের লগইন দিয়ে চেক হয়। তারা প্যানেল বদলালে এটা বন্ধ হয়ে যেতে পারে।</p>
        <div className="grid g2">
          <div><label>একটি কোম্পানি ২৪ ঘণ্টায় কতটি নতুন নম্বর চেক করতে পারবে</label><input name="fraudDailyLimit" type="number" min="0" defaultValue={p.fraudDailyLimit} /></div>
        </div>
        <p className="mute">কুরিয়ারের চেক লিমিট সব কোম্পানি মিলে খরচ হয়। তাই একই নম্বরের রেজাল্ট ৭ দিন সেভ থাকে, আর সেভ করা রেজাল্ট এই লিমিটে ধরা হয় না।</p>
        <p><button className="btn">সেভ</button></p>
      </form>
      <div className="card" style={{ maxWidth: 760 }}>
        <h3>🧪 টেস্ট</h3>
        <form action={testFraudApi} className="row">
          <input name="phone" placeholder="যেকোনো মোবাইল 01XXXXXXXXX" style={{ maxWidth: 240 }} required />
          <button className="btn">চালু কুরিয়ারগুলো টেস্ট করুন</button>
        </form>
        <p className="mute">প্রতিটি কুরিয়ারের উত্তর বা সমস্যা উপরে দেখাবে। প্রতি টেস্টে কুরিয়ারের লিমিট থেকে ১টি চেক খরচ হয়।</p>
      </div>
    </>
  );
}
