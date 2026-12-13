import { headers } from "next/headers";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { saveSettings, rotateApiKey, addStaff } from "@/app/actions";
import { COURIER_NAMES } from "@/lib/couriers";
import { Flash } from "@/components/ui";
export const dynamic = "force-dynamic";

const F = ({ s, name, label, type = "text", ph }) => (
  <div><label>{label}</label><input name={name} type={type} defaultValue={s[name] || ""} placeholder={ph} autoComplete="off" /></div>
);
const Chk = ({ s, name, label }) => (
  <label className="row" style={{ gap: 8 }}>
    <input type="hidden" name={"_" + name} value="1" />
    <input type="checkbox" name={name} defaultChecked={s[name]} style={{ width: "auto" }} /> {label}
  </label>
);

export default async function Settings({ searchParams }) {
  const sp = await searchParams;
  const u = await requireUser();
  const s = u.store;
  const staff = await db.user.findMany({ where: { storeId: s.id }, orderBy: { createdAt: "asc" } });
  const h = await headers();
  const base = `${h.get("x-forwarded-proto") || "http"}://${h.get("host")}`;
  return (
    <>
      <div className="top"><h1>সেটিংস</h1></div>
      <Flash sp={sp} />

      <form action={saveSettings} className="card">
        <input type="hidden" name="section" value="store" />
        <h3>দোকান</h3>
        <div className="grid g2"><F s={s} name="name" label="দোকানের নাম" /><F s={s} name="phone" label="মোবাইল" /></div>
        <p><button className="btn">সেভ</button></p>
      </form>

      <form action={saveSettings} className="card">
        <input type="hidden" name="section" value="courier" />
        <h3>🚚 কুরিয়ার</h3>
        <label>ডিফল্ট কুরিয়ার</label>
        <select name="defaultCourier" defaultValue={s.defaultCourier} style={{ maxWidth: 260 }}>
          {Object.entries(COURIER_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <p className="mute">Test মোডে আসল পার্সেল বুক হয় না, শুধু সিস্টেম পরীক্ষা করা যায়।</p>
        <h4>Steadfast</h4>
        <div className="grid g2"><F s={s} name="steadfastKey" label="API Key" /><F s={s} name="steadfastSecret" label="Secret Key" type="password" /></div>
        <h4>Pathao</h4>
        <div className="grid g3">
          <F s={s} name="pathaoClientId" label="Client ID" /><F s={s} name="pathaoClientSecret" label="Client Secret" type="password" />
          <F s={s} name="pathaoStoreId" label="Store ID" /><F s={s} name="pathaoUsername" label="Merchant ইমেইল" />
          <F s={s} name="pathaoPassword" label="Merchant পাসওয়ার্ড" type="password" />
        </div>
        <h4>RedX</h4>
        <div className="grid g3"><F s={s} name="redxToken" label="API Token" type="password" /><F s={s} name="redxAreaId" label="ডিফল্ট Area ID" /><F s={s} name="redxAreaName" label="ডিফল্ট Area নাম" /></div>
        <p><button className="btn">সেভ</button></p>
      </form>

      <form action={saveSettings} className="card">
        <input type="hidden" name="section" value="sms" />
        <h3>💬 অটো SMS</h3>
        <div className="grid g3">
          <div><label>SMS প্রোভাইডার</label>
            <select name="smsProvider" defaultValue={s.smsProvider}><option value="TEST">Test (শুধু লগ)</option><option value="BULKSMSBD">BulkSMSBD</option></select></div>
          <F s={s} name="smsApiKey" label="API Key" type="password" /><F s={s} name="smsSenderId" label="Sender ID" />
        </div>
        <Chk s={s} name="smsOnPlaced" label="অর্ডার আসলে SMS" />
        <label>টেমপ্লেট: অর্ডার পেয়েছি</label><textarea name="tplPlaced" defaultValue={s.tplPlaced} />
        <Chk s={s} name="smsOnConfirmed" label="কনফার্ম হলে SMS" />
        <label>টেমপ্লেট: কনফার্ম</label><textarea name="tplConfirmed" defaultValue={s.tplConfirmed} />
        <Chk s={s} name="smsOnShipped" label="কুরিয়ারে গেলে SMS" />
        <label>টেমপ্লেট: কুরিয়ারে পাঠানো</label><textarea name="tplShipped" defaultValue={s.tplShipped} />
        <p className="mute">ভ্যারিয়েবল: {"{name} {orderNo} {amount} {tracking} {store}"}</p>
        <p><button className="btn">সেভ</button></p>
      </form>

      <form action={saveSettings} className="card">
        <input type="hidden" name="section" value="fraud" />
        <h3>🛡️ ফ্রড প্রোটেকশন</h3>
        <Chk s={s} name="autoHoldRisky" label="উচ্চ ঝুঁকির অর্ডার নিজে থেকেই হোল্ডে রাখো" />
        <p><button className="btn">সেভ</button></p>
      </form>

      <div className="card">
        <h3>🔌 ওয়েবসাইট/ল্যান্ডিং পেজ কানেক্ট (API)</h3>
        <p>API Key: <code>{s.apiKey}</code></p>
        <form action={rotateApiKey}><button className="btn sec sm">নতুন Key তৈরি করুন</button></form>
        <p className="mute" style={{ marginTop: 12 }}>আপনার ওয়েবসাইট/WooCommerce/ল্যান্ডিং পেজ থেকে অর্ডার পাঠাতে:</p>
        <pre style={{ background: "#0f172a", color: "#e2e8f0", padding: 12, borderRadius: 8, overflow: "auto", fontSize: 13 }}>{`POST ${base}/api/v1/orders
X-API-Key: ${s.apiKey}
Content-Type: application/json

{ "customerName": "রহিম", "phone": "01712345678",
  "address": "মিরপুর ১০, ঢাকা", "items": "টি-শার্ট x2",
  "totalAmount": 1200, "codAmount": 1200 }`}</pre>
        <p className="mute">ফ্রড চেক API: <code>GET {base}/api/v1/fraud?phone=01712345678</code> (একই X-API-Key হেডার)</p>
      </div>

      <div className="card">
        <h3>👥 টিম</h3>
        <table><tbody>{staff.map((x) => <tr key={x.id}><td>{x.name}</td><td>{x.email}</td><td><span className="badge">{x.role}</span></td></tr>)}</tbody></table>
        {u.role === "OWNER" && (
          <form action={addStaff} className="grid g4" style={{ alignItems: "end", marginTop: 10 }}>
            <div><label>নাম</label><input name="name" /></div>
            <div><label>ইমেইল</label><input name="email" type="email" required /></div>
            <div><label>পাসওয়ার্ড</label><input name="password" type="password" required /></div>
            <div><button className="btn">স্টাফ যোগ করুন</button></div>
          </form>
        )}
      </div>
    </>
  );
}
