import Link from "next/link";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { baseUrl } from "@/lib/baseUrl";
import { pixelReady, capiReady, CAPI_LABEL } from "@/lib/tracking";
import { saveTracking, testTracking } from "@/app/tracking-actions";
import { Flash, tk, dt } from "@/components/ui";
export const dynamic = "force-dynamic";

const pre = { background: "#0f172a", color: "#e2e8f0", padding: 12, borderRadius: 8, overflow: "auto", fontSize: 13 };
const On = ({ on, label }) => <span className={`badge ${on ? "b-DELIVERED" : ""}`}>{on ? "✓" : "✕"} {label}</span>;

export default async function Tracking({ searchParams }) {
  const sp = await searchParams;
  const u = await requireUser();
  const s = u.store;
  if (u.role !== "OWNER") return <><div className="top"><h1>পিক্সেল ও ট্র্যাকিং</h1></div><p className="mute card">এই সেটআপ শুধু মালিক দেখতে ও বদলাতে পারবেন।</p></>;
  const sent = await db.order.findMany({ where: { storeId: s.id, capiStatus: { not: null } }, orderBy: { createdAt: "desc" }, take: 10 });
  const base = baseUrl(await headers());
  return (
    <>
      <div className="top">
        <h1>পিক্সেল ও ট্র্যাকিং</h1>
        <div className="row"><On on={pixelReady(s)} label="পিক্সেল" /><On on={capiReady(s)} label="সার্ভার-সাইড" /></div>
      </div>
      <Flash sp={sp} />

      <form action={saveTracking} className="card">
        <h3>Meta (Facebook) সেটআপ</h3>
        <p className="mute">এই সেটআপ শুধু {s.name}-এর। অন্য কোনো কোম্পানি এটা দেখতে বা ব্যবহার করতে পারে না।</p>
        <label className="row" style={{ gap: 8 }}><input type="checkbox" name="trackingOn" defaultChecked={s.trackingOn} style={{ width: "auto" }} /> ট্র্যাকিং চালু</label>
        <div className="grid g2">
          <div><label htmlFor="px">Pixel ID</label><input id="px" name="metaPixelId" inputMode="numeric" defaultValue={s.metaPixelId || ""} autoComplete="off" /></div>
          <div><label htmlFor="tk">Conversions API Access Token</label><input id="tk" name="metaCapiToken" type="password" autoComplete="new-password" placeholder={s.metaCapiToken ? "সেভ করা আছে। বদলাতে নতুন টোকেন দিন" : ""} /></div>
          <div>
            <label htmlFor="pu">Purchase কখন ধরা হবে</label>
            <select id="pu" name="metaPurchaseOn" defaultValue={s.metaPurchaseOn}>
              <option value="PLACED">অর্ডার আসলেই</option>
              <option value="CONFIRMED">অর্ডার কনফার্ম করলে</option>
            </select>
          </div>
          <div><label htmlFor="tc">Test Event Code (শুধু পরীক্ষার জন্য)</label><input id="tc" name="metaTestCode" defaultValue={s.metaTestCode || ""} placeholder="TEST12345" autoComplete="off" /></div>
        </div>
        {s.metaCapiToken && <label className="row" style={{ gap: 8 }}><input type="checkbox" name="removeToken" style={{ width: "auto" }} /> সেভ করা টোকেন মুছে ফেলুন</label>}
        <p className="mute">Events Manager → আপনার Pixel → Settings থেকে Pixel ID নিন, আর Conversions API অংশে &quot;Generate access token&quot; চাপুন। Test Code পাবেন Test Events ট্যাবে।</p>
        <p className="mute">&quot;কনফার্ম করলে&quot; বাছলে ফেক বা বাতিল অর্ডার Purchase হিসেবে গোনা হয় না, তবে এর জন্য Access Token লাগবে।</p>
        <button className="btn">সেভ</button>
      </form>

      <div className="card">
        <h3>সংযোগ পরীক্ষা</h3>
        <p className="mute">সেভ করা Test Event Code দিয়ে Meta-তে একটা টেস্ট ইভেন্ট যাবে।</p>
        <form action={testTracking}><button className="btn sec">টেস্ট ইভেন্ট পাঠান</button></form>
      </div>

      <div className="card">
        <h3>ওয়েবসাইটে বসান</h3>
        <p><b>WordPress:</b> EcomFlow প্লাগিনের ১.১.০ বা পরের ভার্সনে &quot;ট্র্যাকিং&quot; চালু করুন। আর কোনো কোড লাগবে না।</p>
        <p><b>অন্য ওয়েবসাইট:</b> এই কোড প্রতিটা পেজের <code>{"<head>"}</code>-এ বসান। PageView নিজে থেকেই যাবে।</p>
        <pre style={pre}>{`<script async src="${base}/api/t/${s.id}/pixel.js"></script>`}</pre>
        <p className="mute">সাইটে একই Pixel আগে থেকে বসানো থাকলে সেটা সরিয়ে দিন, নাহলে ইভেন্ট দুইবার গোনা হবে।</p>
        <details>
          <summary>ডেভেলপারের জন্য: বাকি ইভেন্ট ও Purchase</summary>
          <pre style={pre}>{`// ViewContent, AddToCart, InitiateCheckout
(window.ecomflow = window.ecomflow || []).push(
  ["track", "AddToCart", { value: 1200, currency: "BDT", content_ids: ["SKU1"], content_type: "product" }]);

// অর্ডার পাঠানোর সময় /api/v1/orders-এর JSON-এ এগুলো যোগ করুন
//   ব্রাউজারে: window.ecomflow.visitor()  →  fbp, fbc, userAgent, sourceUrl
//   আপনার সার্ভারে: clientIp (ভিজিটরের IP), eventId (নিজের অর্ডার আইডি)

// ধন্যবাদ পেজে, একই eventId দিয়ে
window.ecomflow.push(["track", "Purchase", { value: 1200, currency: "BDT" }, "একই eventId"]);`}</pre>
        </details>
      </div>

      <div className="card">
        <h3>সার্ভার থেকে পাঠানো Purchase (শেষ ১০টি)</h3>
        {sent.length ? (
          <table>
            <thead><tr><th>অর্ডার</th><th>সময়</th><th>মূল্য</th><th>অবস্থা</th></tr></thead>
            <tbody>{sent.map((o) => (
              <tr key={o.id}><td><Link href={`/orders/${o.id}`}>#{o.orderNo}</Link></td><td>{dt(o.capiAt || o.createdAt)}</td><td>{tk(o.totalAmount)}</td>
                <td>{CAPI_LABEL[o.capiStatus]}{o.capiError && <div className="mute">{o.capiError}</div>}</td></tr>
            ))}</tbody>
          </table>
        ) : <p className="mute">এখনো কোনো Purchase পাঠানো হয়নি। হাতে লেখা অর্ডার এখানে আসে না, শুধু ওয়েবসাইটের অর্ডার আসে।</p>}
      </div>
    </>
  );
}
