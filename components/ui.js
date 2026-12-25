import { RISK_LABEL } from "@/lib/fraud";
export const STATUS_LABEL = { PENDING: "পেন্ডিং", HOLD: "হোল্ড (ঝুঁকি)", CONFIRMED: "কনফার্মড", CANCELLED: "ক্যানসেল", SHIPPED: "কুরিয়ারে", DELIVERED: "ডেলিভারড", RETURNED: "রিটার্ন" };
export const Status = ({ s }) => <span className={`badge b-${s}`}>{STATUS_LABEL[s] || s}</span>;
export const Risk = ({ r }) => (r ? <span className={`badge r-${r}`}>{RISK_LABEL[r]}</span> : null);
// Customer's delivery record under the risk label; n comes from riskNumbers()
export const RiskNumbers = ({ n }) => {
  if (!n) return null;
  if (n.rate === null) return <div className="mute">{n.orders}টি অর্ডার</div>;
  return (
    <div className="mute">
      <b style={{ color: "var(--ink)" }}>{n.rate}%</b> সফল
      <br />{n.delivered === null ? `${n.parcels}+ পার্সেল` : `${n.delivered} ডেলিভারি · ${n.returned} ফেরত`}
    </div>
  );
};
export const Flash = ({ sp }) => (
  <>
    {sp?.err && <div className="err">{sp.err}</div>}
    {sp?.ok && <div className="okmsg">{sp.ok}</div>}
  </>
);
export const tk = (n) => "৳" + Number(n || 0).toLocaleString("en-IN");
export const dt = (d) => new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" });
