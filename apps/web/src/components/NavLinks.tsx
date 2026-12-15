"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const LINKS = [
  { href: "/scholarships", label: "Scholarships" },
  { href: "/loans", label: "Loans" },
  { href: "/universities", label: "Universities" },
  { href: "/programs", label: "Programs" },
  { href: "/matches", label: "My matches" },
  { href: "/tracker", label: "Tracker" },
];

export function NavLinks() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => path === href || path.startsWith(`${href}/`);
  return (
    <>
      <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={`rounded-md px-3 py-2 text-sm font-medium ${active(l.href) ? "bg-brand-50 text-brand-700" : "text-slate-700 hover:bg-slate-100"}`}>
            {l.label}
          </Link>
        ))}
        <Link href="/profile" className="btn-primary ml-2">My profile</Link>
      </nav>
      <button className="btn-secondary md:hidden" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((o) => !o)}>
        Menu
      </button>
      {open && (
        <nav id="mobile-nav" className="absolute inset-x-0 top-14 border-b border-slate-200 bg-white p-3 shadow md:hidden" aria-label="Main">
          {[...LINKS, { href: "/profile", label: "My profile" }].map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className={`block rounded-md px-3 py-2 text-sm font-medium ${active(l.href) ? "bg-brand-50 text-brand-700" : "text-slate-700"}`}>
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
