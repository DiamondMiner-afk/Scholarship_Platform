"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { AwardResult, LeafResult } from "@sw/eligibility";
import { deadlineBadge } from "@/lib/format";
import { hasProfileData, useProfile } from "@/lib/store";
import { SaveToTracker } from "./SaveToTracker";
import { Badge, DeadlineBadge, EmptyState, RegionBadge } from "./ui";

interface MatchItem {
  id: string;
  slug: string;
  kind: "SCHOLARSHIP" | "LOAN";
  title: string;
  provider: string;
  summary: string;
  closesAt: { at: string; zone: string } | null;
  region: "INDIA" | "ABROAD" | "ALL";
  label: "ELIGIBLE" | "NEEDS_INFO" | "NEAR_MISS";
  award: AwardResult | null;
  valueText: string | null;
  daysLeft: number | null;
  missing: string[];
  failed: LeafResult[];
}

const TABS = [
  { key: "ELIGIBLE", label: "Eligible", tone: "green" },
  { key: "NEEDS_INFO", label: "Needs info", tone: "amber" },
  { key: "NEAR_MISS", label: "Near miss", tone: "red" },
] as const;

export function MatchList({ attrLabels }: { attrLabels: Record<string, string> }) {
  const [profile, , hydrated] = useProfile();
  const [kind, setKind] = useState<"" | "SCHOLARSHIP" | "LOAN">("");
  const [region, setRegion] = useState<"ALL" | "INDIA" | "ABROAD">("ALL");
  const [tab, setTab] = useState<MatchItem["label"]>("ELIGIBLE");
  const [items, setItems] = useState<MatchItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated || !hasProfileData(profile)) return;
    const ctrl = new AbortController();
    fetch("/api/v1/matches", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profile, kind: kind || undefined, region }),
      signal: ctrl.signal,
    })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? "Could not load matches");
        setItems(d.items);
        setError(null);
      })
      .catch((e) => { if (e.name !== "AbortError") setError(e.message); });
    return () => ctrl.abort();
  }, [hydrated, profile, kind, region]);

  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.key, items?.filter((i) => i.label === t.key).length ?? 0])), [items]);
  const shown = items?.filter((i) => i.label === tab) ?? [];

  if (!hydrated) return <p className="muted">Loading…</p>;
  if (!hasProfileData(profile)) {
    return (
      <EmptyState title="Tell us about yourself first">
        <p>Add your marks and study plans, or upload your resume, and we&apos;ll list every scholarship and loan you qualify for.</p>
        <Link href="/profile" className="btn-primary mt-4">Build my profile</Link>
      </EmptyState>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Match type" className="flex gap-1 rounded-lg bg-slate-100 p-1">
          {TABS.map((t) => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${tab === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
              {t.label} <span className="ml-1 text-xs text-slate-500">{counts[t.key]}</span>
            </button>
          ))}
        </div>
        <select aria-label="Type" className="input w-auto" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
          <option value="">Scholarships & loans</option>
          <option value="SCHOLARSHIP">Scholarships only</option>
          <option value="LOAN">Loans only</option>
        </select>
        <select aria-label="Region" className="input w-auto" value={region} onChange={(e) => setRegion(e.target.value as typeof region)}>
          <option value="ALL">India & abroad</option>
          <option value="INDIA">India only</option>
          <option value="ABROAD">Abroad only</option>
        </select>
        <Link href="/profile" className="btn-ghost ml-auto">Edit profile</Link>
      </div>

      {error && <p role="alert" className="mt-4 text-sm text-rose-700">{error}</p>}
      {items === null && !error && <p className="muted mt-6">Finding your matches…</p>}

      {items !== null && (
        <div className="mt-6 space-y-3">
          {tab === "NEEDS_INFO" && shown.length > 0 && <p className="muted">You might qualify for these. Open one and answer a question or two to find out.</p>}
          {tab === "NEAR_MISS" && shown.length > 0 && <p className="muted">You miss these by one criterion. Worth a look if your scores are about to change.</p>}
          {shown.length === 0 && (
            <EmptyState title={tab === "ELIGIBLE" ? "No confirmed matches yet" : "Nothing here"}>
              {tab === "ELIGIBLE" && "Fill in more of your profile (marks, exams, income), or check the Needs info tab."}
            </EmptyState>
          )}
          {shown.map((m) => (
            <article key={m.id} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-start">
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <RegionBadge region={m.region} />
                  <Badge>{m.kind === "LOAN" ? "Loan" : "Scholarship"}</Badge>
                  <DeadlineBadge badge={deadlineBadge(m.closesAt)} />
                </div>
                <h3 className="mt-2 font-semibold text-slate-900"><Link href={`/opportunities/${m.slug}`} className="hover:text-brand-700 hover:underline">{m.title}</Link></h3>
                <p className="text-sm text-slate-500">{m.provider}</p>
                {m.label === "ELIGIBLE" && m.award && <p className="mt-2 text-sm"><span className="font-semibold text-emerald-800">Your award: {m.award.text}</span></p>}
                {m.label === "NEEDS_INFO" && <p className="mt-2 text-sm text-amber-900">Still needed: {m.missing.map((k) => attrLabels[k] ?? k).join(", ")}</p>}
                {m.label === "NEAR_MISS" && m.failed[0] && (
                  <p className="mt-2 text-sm text-rose-800">Missed: {m.failed[0].text}{m.failed[0].studentValue && ` (you: ${m.failed[0].studentValue}${m.failed[0].gap ? `, ${m.failed[0].gap}` : ""})`}</p>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                {m.valueText && <p className="text-lg font-bold text-slate-900">{m.valueText}</p>}
                <div className="flex gap-1">
                  <SaveToTracker compact item={{ id: m.id, slug: m.slug, kind: m.kind, title: m.title, closesAt: m.closesAt }} />
                  <Link href={`/opportunities/${m.slug}#check`} className="btn-secondary px-3 py-1">{m.label === "NEEDS_INFO" ? "Answer & check" : "Details"}</Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
