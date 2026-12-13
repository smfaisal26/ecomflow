import { RISK_LABEL } from "@/lib/fraud";
export const STATUS_LABEL = { PENDING: "পেন্ডিং", HOLD: "হোল্ড (ঝুঁকি)", CONFIRMED: "কনফার্মড", CANCELLED: "ক্যানসেল", SHIPPED: "কুরিয়ারে", DELIVERED: "ডেলিভারড", RETURNED: "রিটার্ন" };
export const Status = ({ s }) => <span className={`badge b-${s}`}>{STATUS_LABEL[s] || s}</span>;
export const Risk = ({ r }) => (r ? <span className={`badge r-${r}`}>{RISK_LABEL[r]}</span> : null);
export const Flash = ({ sp }) => (
  <>
    {sp?.err && <div className="err">{sp.err}</div>}
    {sp?.ok && <div className="okmsg">{sp.ok}</div>}
  </>
);
export const tk = (n) => "৳" + Number(n || 0).toLocaleString("en-IN");
export const dt = (d) => new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" });
