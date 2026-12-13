import { requireSuperAdmin } from "@/lib/auth";
import { getPlatform } from "@/lib/platform";
import { savePlatform, checkSmsBalance } from "@/app/admin-actions";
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
        <div className="grid g3">
          <div><label>প্রোভাইডার</label><select name="smsProvider" defaultValue={p.smsProvider}><option value="TEST">Test (SMS যাবে না, শুধু লগ)</option><option value="BULKSMSBD">BulkSMSBD</option></select></div>
          <div><label>API Key</label><input name="smsApiKey" type="password" defaultValue={p.smsApiKey || ""} autoComplete="off" /></div>
          <div><label>Sender ID</label><input name="smsSenderId" defaultValue={p.smsSenderId || ""} /></div>
          <div><label>সেলারদের কাছে প্রতি SMS দাম (৳)</label><input name="smsRate" type="number" step="0.01" min="0" defaultValue={p.smsRate} /></div>
        </div>
        <p className="mute">কোম্পানিগুলো SMS পাঠালে তাদের নিজের SMS ব্যালেন্স থেকে কাটা হবে। ব্যালেন্স শেষ হলে SMS যাবে না।</p>
        <h3 style={{ marginTop: 16 }}>💳 পেমেন্ট নম্বর (সেলাররা এখানে টাকা পাঠাবে)</h3>
        <div className="grid g2">
          <div><label>bKash নম্বর</label><input name="bkashNumber" defaultValue={p.bkashNumber || ""} /></div>
          <div><label>Nagad নম্বর</label><input name="nagadNumber" defaultValue={p.nagadNumber || ""} /></div>
        </div>
        <h3 style={{ marginTop: 16 }}>🔐 সাইনআপ</h3>
        <label className="row" style={{ gap: 8 }}><input type="checkbox" name="allowSignup" defaultChecked={p.allowSignup} style={{ width: "auto" }} /> সেলাররা নিজে ওয়েবসাইট থেকে সাইনআপ করতে পারবে (বন্ধ করলে শুধু আপনি কোম্পানি তৈরি করবেন)</label>
        <p><button className="btn">সেভ</button></p>
      </form>
      {p.smsProvider === "BULKSMSBD" && <form action={checkSmsBalance}><button className="btn sec">BulkSMSBD ব্যালেন্স চেক করুন</button></form>}
    </>
  );
}
