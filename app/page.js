import Link from "next/link";
import { listPackages } from "@/lib/plans";
import { getPlatform } from "@/lib/platform";
export const dynamic = "force-dynamic";
import { tk } from "@/components/ui";
const FEATS = [
  ["📦", "অর্ডার ম্যানেজমেন্ট", "সব অর্ডার এক জায়গায়। এক ক্লিকে কনফার্ম, ক্যানসেল, বাল্ক অ্যাকশন।"],
  ["🚚", "কুরিয়ার অটোমেশন", "Steadfast, Pathao, RedX-এ এক ক্লিকে পার্সেল বুক ও অটো ট্র্যাকিং।"],
  ["🛡️", "ফেক অর্ডার ধরুন", "ফোন নম্বর দিয়ে কাস্টমারের ডেলিভারি/রিটার্ন রেকর্ড। ঝুঁকিপূর্ণ অর্ডার অটো হোল্ড।"],
  ["💬", "অটো SMS", "অর্ডার পেলে, কনফার্ম হলে, কুরিয়ারে গেলে কাস্টমার নিজে থেকেই SMS পাবে।"],
  ["🔌", "ওয়েবসাইট কানেক্ট", "ল্যান্ডিং পেজ/WooCommerce থেকে API দিয়ে অর্ডার সরাসরি চলে আসবে।"],
  ["👥", "টিম", "মডারেটর/স্টাফ যোগ করুন, সবাই একই প্যানেলে কাজ করবে।"],
];
export default async function Home() {
  const [pkgs, platform] = await Promise.all([listPackages(), getPlatform()]);
  const cta = platform.allowSignup ? "/signup" : "/login";
  return (
    <>
      <nav className="pub"><b style={{ fontSize: "1.2rem" }}>⚡ EcomFlow</b><div className="row"><Link href="/login" className="btn sec">লগইন</Link>{platform.allowSignup && <Link href="/signup" className="btn">ফ্রি শুরু করুন</Link>}</div></nav>
      <section className="hero">
        <h1>অর্ডার থেকে ডেলিভারি,<br />সবকিছু অটোমেটিক।</h1>
        <p style={{ fontSize: "1.15rem", color: "var(--mute)", maxWidth: 620 }}>বাংলাদেশের অনলাইন সেলারদের জন্য অর্ডার ম্যানেজমেন্ট, কুরিয়ার বুকিং, ফ্রড চেক আর অটো SMS এক প্যানেলে। রিটার্ন কমান, সময় বাঁচান।</p>
        <p><Link href={cta} className="btn">{platform.allowSignup ? "ফ্রি অ্যাকাউন্ট খুলুন →" : "লগইন করুন →"}</Link></p>
        <div className="feat">{FEATS.map(([i, t, d]) => <div key={t} className="card"><div style={{ fontSize: 28 }}>{i}</div><h3>{t}</h3><p className="mute">{d}</p></div>)}</div>
        <h2 style={{ marginTop: "2rem" }}>প্রাইসিং</h2>
        <div className="price">{pkgs.map((p) => (
          <div key={p.id} className="card"><h3>{p.name}</h3><div className="p">{p.price ? tk(p.price) : "ফ্রি"}<span className="mute">/{p.durationDays} দিন</span></div>
            <p>মাসে {p.orderLimit.toLocaleString()} অর্ডার · {p.staffLimit} জন ইউজার{p.smsBonus ? ` · ${p.smsBonus}টি SMS ফ্রি` : ""}<br />সব কুরিয়ার, SMS ও ফ্রড চেক</p>
            {p.features && <p className="mute">{p.features}</p>}</div>
        ))}</div>
        <p className="mute" style={{ marginTop: "2rem" }}>© {new Date().getFullYear()} EcomFlow · 10xGrowth</p>
      </section>
    </>
  );
}
