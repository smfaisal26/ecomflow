import { requireSuperAdmin } from "@/lib/auth";
import { getPlatform } from "@/lib/platform";
import { savePlatform, checkSmsBalance, sendTestSms } from "@/app/admin-actions";
import { Flash } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function AdminSettings({ searchParams }) {
  await requireSuperAdmin();
  const sp = await searchParams;
  const p = await getPlatform();
  return (
    <>
      <div className="top"><h1>SMS API ও পেমেন্ট সেটিংস</h1></div>
      <Flash sp={sp} />
      <form action={savePlatform} className="card" style={{ maxWidth: 760 }}>
        <h3>💬 SMS গেটওয়ে (সব কোম্পানির জন্য একটাই)</h3>
        <p className="mute">যেকোনো SMS কোম্পানির API বসাতে পারবেন। তাদের ডকুমেন্টেশনে যে SMS পাঠানোর লিংক দেওয়া আছে, সেটা নিচে বসান। লিংকের ভেতরে key, নম্বর আর মেসেজের জায়গায় এই শব্দগুলো লিখুন:
          <br /><code>{"{api_key}"}</code> API key · <code>{"{sender_id}"}</code> Sender ID · <code>{"{number}"}</code> নম্বর 8801XXXXXXXXX · <code>{"{number11}"}</code> নম্বর 01XXXXXXXXX · <code>{"{message}"}</code> মেসেজ</p>
        <div className="grid g2">
          <div><label>অবস্থা</label><select name="smsProvider" defaultValue={p.smsProvider === "CUSTOM" ? "CUSTOM" : "TEST"}><option value="TEST">বন্ধ (Test: SMS যাবে না, শুধু লগ)</option><option value="CUSTOM">চালু (নিচের API দিয়ে পাঠাবে)</option></select></div>
          <div><label>Method</label><select name="smsMethod" defaultValue={p.smsMethod || "GET"}><option value="GET">GET</option><option value="POST">POST (form)</option></select></div>
        </div>
        <label>SMS পাঠানোর URL</label>
        <input name="smsUrl" defaultValue={p.smsUrl || ""} placeholder="https://api.example.com/sms?api_key={api_key}&senderid={sender_id}&number={number}&message={message}" autoComplete="off" />
        <div className="grid g3">
          <div><label>API Key</label><input name="smsApiKey" type="password" defaultValue={p.smsApiKey || ""} autoComplete="off" /></div>
          <div><label>Sender ID</label><input name="smsSenderId" defaultValue={p.smsSenderId || ""} /></div>
          <div><label>সফল হলে উত্তরে যে লেখা থাকে (ঐচ্ছিক)</label><input name="smsSuccess" defaultValue={p.smsSuccess || ""} placeholder="যেমন: success বা 202" /></div>
        </div>
        <label>ব্যালেন্স চেকের URL (ঐচ্ছিক)</label>
        <input name="smsBalanceUrl" defaultValue={p.smsBalanceUrl || ""} placeholder="https://api.example.com/balance?api_key={api_key}" autoComplete="off" />
        <div className="grid g3">
          <div><label>সেলারদের কাছে প্রতি SMS দাম (৳)</label><input name="smsRate" type="number" step="0.01" min="0" defaultValue={p.smsRate} /></div>
        </div>
        <p className="mute">কোম্পানিগুলো SMS পাঠালে তাদের নিজের SMS ব্যালেন্স থেকে কাটা হবে। ব্যালেন্স শেষ হলে SMS যাবে না। "সফল হলে উত্তরে যে লেখা" খালি রাখলে গেটওয়ে HTTP 200 দিলেই সফল ধরা হবে।</p>
        <h3 style={{ marginTop: 16 }}>💳 পেমেন্ট নম্বর (সেলাররা এখানে টাকা পাঠাবে)</h3>
        <div className="grid g2">
          <div><label>bKash নম্বর</label><input name="bkashNumber" defaultValue={p.bkashNumber || ""} /></div>
          <div><label>Nagad নম্বর</label><input name="nagadNumber" defaultValue={p.nagadNumber || ""} /></div>
        </div>
        <h3 style={{ marginTop: 16 }}>🔐 সাইনআপ</h3>
        <label className="row" style={{ gap: 8 }}><input type="checkbox" name="allowSignup" defaultChecked={p.allowSignup} style={{ width: "auto" }} /> সেলাররা নিজে ওয়েবসাইট থেকে সাইনআপ করতে পারবে (বন্ধ করলে শুধু আপনি কোম্পানি তৈরি করবেন)</label>
        <p><button className="btn">সেভ</button></p>
      </form>
      <div className="card" style={{ maxWidth: 760 }}>
        <h3>🧪 গেটওয়ে টেস্ট</h3>
        <form action={sendTestSms} className="row">
          <input name="phone" placeholder="আপনার মোবাইল 01XXXXXXXXX" style={{ maxWidth: 220 }} required />
          <input name="message" placeholder="মেসেজ (ঐচ্ছিক)" style={{ maxWidth: 260 }} />
          <button className="btn">টেস্ট SMS পাঠান</button>
        </form>
        <p className="mute">কোনো কোম্পানির ব্যালেন্স থেকে কাটা হবে না। গেটওয়ের উত্তর উপরে দেখাবে।</p>
        {p.smsBalanceUrl && <form action={checkSmsBalance}><button className="btn sec">গেটওয়ে ব্যালেন্স চেক করুন</button></form>}
      </div>
    </>
  );
}
