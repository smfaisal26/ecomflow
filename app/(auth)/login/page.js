import Link from "next/link";
import { login } from "@/app/actions";
import { Flash } from "@/components/ui";
export default async function Login({ searchParams }) {
  const sp = await searchParams;
  return (
    <div className="auth card">
      <h2>লগইন</h2>
      <Flash sp={sp} />
      <form action={login}>
        <label>ইমেইল</label><input name="email" type="email" required />
        <label>পাসওয়ার্ড</label><input name="password" type="password" required />
        <p><button className="btn" style={{ width: "100%" }}>লগইন</button></p>
      </form>
      <p className="mute">অ্যাকাউন্ট নেই? <Link href="/signup">ফ্রি সাইনআপ</Link></p>
    </div>
  );
}
