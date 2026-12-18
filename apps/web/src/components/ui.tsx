import Link from "next/link";
import type { ReactNode } from "react";
import type { SourceRef } from "@sw/domain";
import { formatDate } from "@/lib/format";

export function Badge({ tone = "slate", children }: { tone?: "slate" | "green" | "red" | "amber" | "blue" | "violet"; children: ReactNode }) {
  const tones = {
    slate: "border-slate-200 bg-slate-50 text-slate-700",
    green: "border-emerald-200 bg-emerald-50 text-emerald-800",
    red: "border-rose-200 bg-rose-50 text-rose-800",
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    blue: "border-brand-200 bg-brand-50 text-brand-700",
    violet: "border-violet-200 bg-violet-50 text-violet-800",
  };
  return <span className={`chip ${tones[tone]}`}>{children}</span>;
}

export function DeadlineBadge({ badge }: { badge: { text: string; tone: "urgent" | "soon" | "normal" | "closed" } }) {
  const tone = badge.tone === "urgent" ? "red" : badge.tone === "soon" ? "amber" : badge.tone === "closed" ? "slate" : "slate";
  return <Badge tone={tone}>{badge.text}</Badge>;
}

export function RegionBadge({ region }: { region: "INDIA" | "ABROAD" | "ALL" }) {
  return region === "INDIA" ? <Badge tone="violet">India</Badge> : region === "ABROAD" ? <Badge tone="blue">Abroad</Badge> : <Badge>India & abroad</Badge>;
}

export function SourceLine({ source, lastVerifiedAt }: { source: SourceRef; lastVerifiedAt: string }) {
  return (
    <p className="text-xs text-slate-500">
      Source:{" "}
      <a href={source.url} className="underline hover:text-slate-700" rel="nofollow noopener" target="_blank">
        {source.name}
      </a>{" "}
      · License: {source.license} · Last checked {formatDate(lastVerifiedAt)}
    </p>
  );
}

export function PageHeader({ title, intro, children }: { title: string; intro?: ReactNode; children?: ReactNode }) {
  return (
    <div className="border-b border-slate-200 bg-white">
      <div className="container-page py-8">
        <h1 className="h1">{title}</h1>
        {intro && <p className="mt-2 max-w-3xl text-slate-600">{intro}</p>}
        {children}
      </div>
    </div>
  );
}

export function Breadcrumbs({ items }: { items: Array<{ href?: string; label: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3 text-sm text-slate-500">
      {items.map((it, i) => (
        <span key={i}>
          {i > 0 && <span className="mx-1.5">/</span>}
          {it.href ? <Link href={it.href} className="hover:text-slate-800 hover:underline">{it.label}</Link> : <span className="text-slate-700">{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-900">{children}</dd>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card p-8 text-center">
      <p className="font-semibold text-slate-900">{title}</p>
      {children && <div className="mt-2 text-sm text-slate-600">{children}</div>}
    </div>
  );
}
