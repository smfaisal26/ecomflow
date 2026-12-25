import { Risk } from "./ui";
// Pathao gives some accounts a rating instead of numbers
const RATING = { excellent_customer: "খুব ভালো কাস্টমার", good_customer: "ভালো কাস্টমার", regular_customer: "সাধারণ কাস্টমার", new_customer: "নতুন কাস্টমার", fraud_customer: "ফ্রড কাস্টমার" };

export default function FraudCard({ r }) {
  return (
    <div className="card">
      <h3>🛡️ ফ্রড চেক: {r.phone} <Risk r={r.level} /></h3>
      <div className="grid g4" style={{ margin: ".6rem 0" }}>
        <div className="stat"><div className="n">{r.total}</div><div className="l">EcomFlow-এ মোট অর্ডার</div></div>
        <div className="stat"><div className="n" style={{ color: "var(--ok)" }}>{r.delivered}</div><div className="l">ডেলিভারড</div></div>
        <div className="stat"><div className="n" style={{ color: "var(--bad)" }}>{r.returned}</div><div className="l">রিটার্ন</div></div>
        <div className="stat"><div className="n">{r.successRate ?? "-"}{r.successRate !== null && "%"}</div><div className="l">সাকসেস রেট</div></div>
      </div>
      {r.couriers.length > 0 && (
        <table style={{ marginBottom: ".6rem" }}>
          <thead><tr><th>কুরিয়ার</th><th>মোট</th><th>ডেলিভারড</th><th>ক্যানসেল/রিটার্ন</th><th>সাকসেস রেট</th></tr></thead>
          <tbody>{r.couriers.map((c) => (
            <tr key={c.courier}>
              <td>{c.name}</td>
              {c.error ? <td colSpan={4} className="mute">{c.error}</td>
                : c.total === 0 ? <td colSpan={4} className="mute">আগের রেকর্ড নেই{c.reports ? ` · ${c.reports}টি অভিযোগ` : ""}</td>
                : <><td>{c.total ?? c.range ?? "-"}</td><td>{c.delivered ?? "-"}</td><td>{c.cancelled ?? "-"}</td>
                  <td>{c.rate !== null ? `${c.rate}%` : RATING[c.rating] || c.rating || "-"}{c.reports ? ` · ${c.reports}টি অভিযোগ` : ""}</td></>}
            </tr>
          ))}</tbody>
        </table>
      )}
      <p className="mute">{r.reasons.join(" · ")} · {r.stores}টি দোকানের ডেটা (EcomFlow নেটওয়ার্ক)</p>
    </div>
  );
}
