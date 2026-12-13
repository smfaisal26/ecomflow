"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// Sidebar on desktop; on phones a top bar with a ⋮ button that opens the menu.
export default function SideNav({ logo, bg, children }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]); // close after moving to another page
  return (
    <aside className={`side${open ? " open" : ""}`} style={bg ? { background: bg } : undefined}>
      <div className="sidehead">
        <div className="logo">{logo}</div>
        <button type="button" className="dots" aria-label="মেনু" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "✕" : "⋮"}
        </button>
      </div>
      <div className="navlinks">{children}</div>
    </aside>
  );
}
