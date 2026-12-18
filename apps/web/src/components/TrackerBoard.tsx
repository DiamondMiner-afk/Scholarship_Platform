"use client";
import Link from "next/link";
import { deadlineBadge, formatDeadline } from "@/lib/format";
import { useTracker, type TrackerStatus } from "@/lib/store";
import { DeadlineBadge, EmptyState } from "./ui";

const STATUSES: Array<{ value: TrackerStatus; label: string }> = [
  { value: "SAVED", label: "Saved" },
  { value: "PREPARING", label: "Preparing" },
  { value: "APPLIED", label: "Applied" },
  { value: "AWARDED", label: "Awarded / approved" },
  { value: "NOT_SELECTED", label: "Not selected" },
];

export function TrackerBoard() {
  const [items, setItems, hydrated] = useTracker();
  if (!hydrated) return <p className="muted">Loading…</p>;
  if (items.length === 0) {
    return (
      <EmptyState title="Nothing saved yet">
        <p>Use ☆ Save on any scholarship, loan or program to track it here with a document checklist.</p>
        <Link href="/matches" className="btn-primary mt-4">See my matches</Link>
      </EmptyState>
    );
  }
  const sorted = [...items].sort((a, b) => (a.closesAt?.at ?? "9999").localeCompare(b.closesAt?.at ?? "9999"));
  const patch = (id: string, fn: (i: (typeof items)[number]) => (typeof items)[number]) => setItems((prev) => prev.map((i) => (i.id === id ? fn(i) : i)));

  return (
    <div className="space-y-4">
      {sorted.map((it) => {
        const done = it.checklist.filter((c) => c.done).length;
        const href = it.kind === "PROGRAM" ? `/programs/${it.slug}` : `/opportunities/${it.slug}`;
        return (
          <article key={it.id} className="card p-5">
            <div className="flex flex-wrap items-start gap-3">
              <div className="flex-1">
                <h2 className="font-semibold text-slate-900"><Link href={href} className="hover:text-brand-700 hover:underline">{it.title}</Link></h2>
                <p className="text-sm text-slate-500">Deadline: {formatDeadline(it.closesAt)}</p>
              </div>
              <DeadlineBadge badge={deadlineBadge(it.closesAt)} />
              <select aria-label="Status" className="input w-auto" value={it.status} onChange={(e) => patch(it.id, (i) => ({ ...i, status: e.target.value as TrackerStatus }))}>
                {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <button className="btn-ghost text-rose-700 hover:bg-rose-50" onClick={() => setItems((prev) => prev.filter((i) => i.id !== it.id))}>Remove</button>
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-medium text-slate-700">Documents: {done}/{it.checklist.length} ready</summary>
              <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                {it.checklist.map((c, idx) => (
                  <li key={c.label}>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" className="h-4 w-4" checked={c.done}
                        onChange={(e) => patch(it.id, (i) => ({ ...i, checklist: i.checklist.map((x, j) => (j === idx ? { ...x, done: e.target.checked } : x)) }))} />
                      {c.label}
                    </label>
                  </li>
                ))}
              </ul>
            </details>
          </article>
        );
      })}
      <p className="text-xs text-slate-500">Saved in this browser. Email deadline reminders arrive with accounts.</p>
    </div>
  );
}
