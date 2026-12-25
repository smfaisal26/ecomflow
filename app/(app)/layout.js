import Link from "next/link";
import SideNav from "@/components/SideNav";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/actions";
import { storePackage, isExpired } from "@/lib/plans";
export default async function AppLayout({ children }) {
  const u = await requireUser();
  if (u.isSuperAdmin) redirect("/admin");
  const pkg = await storePackage(u.store);
  return (
    <div className="shell">
      <SideNav logo="⚡ EcomFlow">
        <Link href="/dashboard">📊 ড্যাশবোর্ড</Link>
        <Link href="/orders">📦 অর্ডার</Link>
        <Link href="/orders/new">➕ নতুন অর্ডার</Link>
        <Link href="/fraud">🛡️ ফ্রড চেক</Link>
        <Link href="/tracking">📈 পিক্সেল ও ট্র্যাকিং</Link>
        <Link href="/settings">⚙️ সেটিংস</Link>
        <Link href="/billing">💳 প্যাকেজ ও SMS</Link>
        <div className="store">
          {u.store.name}<br />{pkg.name} প্যাকেজ · SMS: {u.store.smsBalance}<br />{u.name}
          <form action={logout}><button className="btn sec sm" style={{ marginTop: 8 }}>লগআউট</button></form>
        </div>
      </SideNav>
      <main>
        {!u.store.active ? (
          <div className="card"><h2>অ্যাকাউন্ট সাময়িকভাবে বন্ধ</h2><p>আপনার কোম্পানির অ্যাকাউন্ট বন্ধ করা আছে। চালু করতে অ্যাডমিনের সাথে যোগাযোগ করুন।</p></div>
        ) : (
          <>
            {isExpired(u.store) && <div className="err">আপনার প্যাকেজের মেয়াদ শেষ, এখন {pkg.name} প্যাকেজ চলছে। <Link href="/billing">রিনিউ করুন</Link></div>}
            {children}
          </>
        )}
      </main>
    </div>
  );
}
