import { createOrderAction } from "@/app/actions";
import { Flash } from "@/components/ui";
export default async function NewOrder({ searchParams }) {
  const sp = await searchParams;
  return (
    <>
      <div className="top"><h1>নতুন অর্ডার</h1></div>
      <Flash sp={sp} />
      <form action={createOrderAction} className="card" style={{ maxWidth: 640 }}>
        <div className="grid g2">
          <div><label>কাস্টমারের নাম *</label><input name="customerName" required /></div>
          <div><label>মোবাইল নম্বর *</label><input name="phone" required placeholder="01XXXXXXXXX" /></div>
        </div>
        <label>পূর্ণ ঠিকানা *</label><textarea name="address" required placeholder="বাসা, রোড, এলাকা, থানা, জেলা" />
        <label>পণ্য</label><input name="items" placeholder="যেমন: কটন টি-শার্ট (L) x2" />
        <div className="grid g2">
          <div><label>মোট টাকা *</label><input name="totalAmount" type="number" step="1" required /></div>
          <div><label>COD (কাস্টমার যা দেবে)</label><input name="codAmount" type="number" step="1" placeholder="খালি রাখলে মোট টাকা" /></div>
        </div>
        <label>নোট (কুরিয়ারের জন্য)</label><input name="note" />
        <p><button className="btn">অর্ডার সেভ করুন</button> <span className="mute">সেভ হলে নিজে থেকেই ফ্রড চেক হবে এবং SMS যাবে।</span></p>
      </form>
    </>
  );
}
