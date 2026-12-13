import Link from "next/link";
import { signup } from "@/app/actions";
import { Flash } from "@/components/ui";
import { getPlatform } from "@/lib/platform";
import { defaultPackage } from "@/lib/plans";
export const dynamic = "force-dynamic";
export default async function Signup({ searchParams }) {
  const sp = await searchParams;
  const [platform, pkg] = await Promise.all([getPlatform(), defaultPackage()]);
  if (!platform.allowSignup)
    return <div className="auth card"><h2>সাইনআপ বন্ধ</h2><p>নতুন অ্যাকাউন্টের জন্য অ্যাডমিনের সাথে যোগাযোগ করুন।</p><p><Link href="/login">লগইন</Link></p></div>;
  return (
    <div className="auth card">
      <h2>ফ্রি অ্যাকাউন্ট খুলুন</h2>
      {pkg && pkg.price === 0 && <p className="mute">মাসে {pkg.orderLimit}টি অর্ডার পর্যন্ত একদম ফ্রি।</p>}
      <Flash sp={sp} />
      <form action={signup}>
        <label>আপনার নাম</label><input name="name" required />
        <label>দোকান/পেজের নাম</label><input name="storeName" required />
        <label>মোবাইল</label><input name="phone" />
        <label>ইমেইল</label><input name="email" type="email" required />
        <label>পাসওয়ার্ড</label><input name="password" type="password" minLength={6} required />
        <p><button className="btn" style={{ width: "100%" }}>অ্যাকাউন্ট খুলুন</button></p>
      </form>
      <p className="mute">আগেই অ্যাকাউন্ট আছে? <Link href="/login">লগইন</Link></p>
    </div>
  );
}
