import { Risk } from "./ui";
export default function FraudCard({ r }) {
  return (
    <div className="card">
      <h3>🛡️ ফ্রড চেক: {r.phone} <Risk r={r.level} /></h3>
      <div className="grid g4" style={{ margin: ".6rem 0" }}>
        <div className="stat"><div className="n">{r.total}</div><div className="l">মোট অর্ডার</div></div>
        <div className="stat"><div className="n" style={{ color: "var(--ok)" }}>{r.delivered}</div><div className="l">ডেলিভারড</div></div>
        <div className="stat"><div className="n" style={{ color: "var(--bad)" }}>{r.returned}</div><div className="l">রিটার্ন</div></div>
        <div className="stat"><div className="n">{r.successRate ?? "-"}{r.successRate !== null && "%"}</div><div className="l">সাকসেস রেট</div></div>
      </div>
      <p className="mute">{r.reasons.join(" · ")} · {r.stores}টি দোকানের ডেটা (EcomFlow নেটওয়ার্ক)</p>
    </div>
  );
}
