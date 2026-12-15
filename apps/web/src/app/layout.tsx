import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { NavLinks } from "@/components/NavLinks";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Scholarship Wrapper — find scholarships, loans and universities you're eligible for", template: "%s · Scholarship Wrapper" },
  description:
    "One place for Indian and international scholarships, education loans and universities. Add your marks or upload your resume and see what you qualify for.",
};

export const viewport: Viewport = { themeColor: "#2553e6", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <div className="bg-amber-50 text-amber-900 border-b border-amber-200">
          <p className="container-page py-1.5 text-center text-xs">
            <strong>Demo data:</strong> every institution, scholarship and loan shown is a fictional sample until real data is imported and reviewed.
          </p>
        </div>
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div className="container-page flex h-14 items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2 font-bold text-slate-900">
              <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-white">S</span>
              <span>Scholarship Wrapper</span>
            </Link>
            <NavLinks />
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="mt-16 border-t border-slate-200 bg-white">
          <div className="container-page grid gap-6 py-8 text-sm text-slate-600 sm:grid-cols-3">
            <div>
              <p className="font-semibold text-slate-900">Scholarship Wrapper</p>
              <p className="mt-1">Indian and international scholarships, loans and universities in one place.</p>
            </div>
            <div>
              <p className="font-semibold text-slate-900">How results work</p>
              <p className="mt-1">Eligibility is decided by published rules, not AI. Results are guidance: always confirm on the official page before applying.</p>
            </div>
            <div>
              <p className="font-semibold text-slate-900">Your data</p>
              <p className="mt-1">Guest checks store nothing. Your profile stays in this browser until accounts are available.</p>
              <Link href="/admin" className="mt-2 inline-block text-brand-700 hover:underline">Editor tools</Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
