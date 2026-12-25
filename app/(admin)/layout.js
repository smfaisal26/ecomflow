import Link from "next/link";
import SideNav from "@/components/SideNav";
import { requireSuperAdmin } from "@/lib/auth";
import { logout } from "@/app/actions";
import { db } from "@/lib/db";
export default async function AdminLayout({ children }) {
  const u = await requireSuperAdmin();
  const [pay, sms] = await Promise.all([
    db.paymentRequest.count({ where: { status: "PENDING" } }),
    db.smsRequest.count({ where: { status: "PENDING" } }),
  ]);
  const pending = pay + sms;
  return (
    <div className="shell">
      <SideNav logo="👑 EcomFlow Admin" bg="#1e1b4b">
        <Link href="/admin">📊 ওভারভিউ</Link>
        <Link href="/admin/companies">🏢 কোম্পানি</Link>
        <Link href="/admin/packages">📦 সাবস্ক্রিপশন প্যাকেজ</Link>
        <Link href="/admin/requests">🔔 রিকোয়েস্ট {pending > 0 && <span className="badge r-HIGH">{pending}</span>}</Link>
        <Link href="/admin/fraud">🛡️ ফ্রড চেক API</Link>
        <Link href="/admin/settings">⚙️ SMS API ও পেমেন্ট</Link>
        <div className="store">
          সুপার অ্যাডমিন<br />{u.email}
          <form action={logout}><button className="btn sec sm" style={{ marginTop: 8 }}>লগআউট</button></form>
        </div>
      </SideNav>
      <main>{children}</main>
    </div>
  );
}
