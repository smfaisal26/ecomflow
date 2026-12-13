import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/actions";
import { activePlan, PLANS } from "@/lib/plans";
export default async function AppLayout({ children }) {
  const u = await requireUser();
  return (
    <div className="shell">
      <aside className="side">
        <div className="logo">⚡ EcomFlow</div>
        <Link href="/dashboard">📊 ড্যাশবোর্ড</Link>
        <Link href="/orders">📦 অর্ডার</Link>
        <Link href="/orders/new">➕ নতুন অর্ডার</Link>
        <Link href="/fraud">🛡️ ফ্রড চেক</Link>
        <Link href="/settings">⚙️ সেটিংস</Link>
        <Link href="/billing">💳 প্ল্যান ও বিলিং</Link>
        {u.isSuperAdmin && <Link href="/admin">👑 অ্যাডমিন</Link>}
        <div className="store">
          {u.store.name}<br />{PLANS[activePlan(u.store)].name} প্ল্যান · {u.name}
          <form action={logout}><button className="btn sec sm" style={{ marginTop: 8 }}>লগআউট</button></form>
        </div>
      </aside>
      <main>{children}</main>
    </div>
  );
}
