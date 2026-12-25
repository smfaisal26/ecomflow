import { requireUser } from "@/lib/auth";
import { fraudCheck } from "@/lib/fraud";
import { normalizePhone, isValidBdPhone } from "@/lib/phone";
import FraudCard from "@/components/FraudCard";
export const dynamic = "force-dynamic";
export default async function Fraud({ searchParams }) {
  const u = await requireUser();
  const sp = await searchParams;
  const phone = sp.phone ? normalizePhone(sp.phone) : "";
  const valid = phone && isValidBdPhone(phone);
  const r = valid ? await fraudCheck(phone, { storeId: u.storeId }) : null;
  return (
    <>
      <div className="top"><h1>ফ্রড চেক</h1></div>
      <form className="card row">
        <input name="phone" defaultValue={sp.phone || ""} placeholder="কাস্টমারের মোবাইল নম্বর" style={{ maxWidth: 300 }} />
        <button className="btn">চেক করুন</button>
        <span className="mute">সব সেলারের ডেলিভারি/রিটার্ন রেকর্ড আর কুরিয়ারের রেকর্ড থেকে হিসাব করা হয়।</span>
      </form>
      {phone && !valid && <div className="err">সঠিক নম্বর দিন (01XXXXXXXXX)</div>}
      {r && <FraudCard r={r} />}
    </>
  );
}
