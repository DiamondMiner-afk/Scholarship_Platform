"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { mergeAnswersIntoProfile, profileToAnswers, type CheckReport, type Question } from "@sw/eligibility";
import { hasProfileData, useProfile } from "@/lib/store";
import { CriteriaList } from "./CriteriaTree";
import { QuestionField } from "./QuestionField";
import { SaveToTracker } from "./SaveToTracker";

interface Props {
  targetId: string;
  slug: string;
  kind: "SCHOLARSHIP" | "LOAN" | "PROGRAM";
  title: string;
  questions: Question[];
  closesAt?: { at: string; zone: string } | null;
}

const VERDICT = {
  ELIGIBLE: { title: "You look eligible", cls: "border-emerald-300 bg-emerald-50 text-emerald-900" },
  NOT_ELIGIBLE: { title: "You don't meet every criterion", cls: "border-rose-300 bg-rose-50 text-rose-900" },
  NEEDS_INFO: { title: "We need a little more information", cls: "border-amber-300 bg-amber-50 text-amber-900" },
} as const;

/**
 * "Am I eligible?" (design doc §2.4). Asks only the questions this item's rule
 * uses, pre-filled from the saved profile. Answers are sent only with the
 * check request and are not stored on the server.
 */
export function Checker({ targetId, slug, kind, title, questions, closesAt }: Props) {
  const [profile, setProfile, hydrated] = useProfile();
  const prefill = useMemo(() => (hydrated ? profileToAnswers(profile) : {}), [hydrated, profile]);
  const [edits, setEdits] = useState<Record<string, unknown>>({});
  const answers = useMemo(() => {
    const base: Record<string, unknown> = {};
    for (const q of questions) if (prefill[q.key] !== undefined) base[q.key] = prefill[q.key];
    return { ...base, ...edits };
  }, [questions, prefill, edits]);

  const [report, setReport] = useState<CheckReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  const prefilledCount = questions.filter((q) => prefill[q.key] !== undefined && !(Array.isArray(prefill[q.key]) && (prefill[q.key] as unknown[]).length === 0)).length;

  async function run(e?: React.FormEvent) {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch(`/api/v1/check/${encodeURIComponent(targetId)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Check failed");
      setReport(data);
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function saveToProfile() {
    setProfile((p) => mergeAnswersIntoProfile(p, answers));
    setSaved(true);
  }

  const missing = new Set(report?.missingQuestions.map((q) => q.key) ?? []);
  const errors = Object.fromEntries((report?.errors ?? []).map((e) => [e.key, e.message]));
  const groups = [...new Set(questions.map((q) => q.group))];

  return (
    <section id="check" className="card overflow-hidden" aria-labelledby="check-title">
      <div className="border-b border-slate-200 bg-brand-50 px-5 py-4">
        <h2 id="check-title" className="h2">Am I eligible?</h2>
        <p className="muted mt-0.5">
          {questions.length} question{questions.length === 1 ? "" : "s"} for this {kind === "PROGRAM" ? "program" : kind.toLowerCase()}.
          {hydrated && prefilledCount > 0 && ` ${prefilledCount} filled in from your profile.`}
          {hydrated && !hasProfileData(profile) && (
            <> No account needed. <Link href="/profile" className="font-medium text-brand-700 hover:underline">Build a profile</Link> to skip these next time.</>
          )}
        </p>
      </div>

      <form onSubmit={run} className="space-y-5 px-5 py-5">
        {groups.map((g) => (
          <div key={g} className="space-y-4">
            {groups.length > 1 && <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{g}</p>}
            {questions.filter((q) => q.group === g).map((q) => (
              <QuestionField key={q.key} q={q} value={answers[q.key]} highlight={missing.has(q.key)} error={errors[q.key]}
                onChange={(v) => setEdits((prev) => ({ ...prev, [q.key]: v }))} />
            ))}
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-primary" disabled={loading}>{loading ? "Checking…" : report ? "Check again" : "Check my eligibility"}</button>
          <span className="text-xs text-slate-500">Your answers are not stored.</span>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
      </form>

      {report && (
        <div ref={resultRef} className="border-t border-slate-200 px-5 py-5" aria-live="polite">
          <div className={`rounded-lg border px-4 py-3 ${VERDICT[report.verdict].cls}`}>
            <p className="font-semibold">{VERDICT[report.verdict].title}</p>
            {report.verdict === "NEEDS_INFO" && report.missingQuestions.length > 0 && (
              <p className="mt-1 text-sm">Answer the highlighted question{report.missingQuestions.length > 1 ? "s" : ""}: {report.missingQuestions.map((q) => q.label).join(", ")}.</p>
            )}
            {report.nearMiss && (
              <p className="mt-1 text-sm">
                So close: only <strong>{report.nearMiss[0].text}</strong> is not met
                {report.nearMiss[0].studentValue && <> (you have {report.nearMiss[0].studentValue}{report.nearMiss[0].gap ? `, ${report.nearMiss[0].gap}` : ""})</>}.
              </p>
            )}
          </div>

          {report.expectedAward && (
            <div className="mt-4 rounded-lg border border-brand-200 bg-white px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Expected award</p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">{report.expectedAward.text}</p>
              {report.expectedAward.possiblyHigher && (
                <p className="text-xs text-slate-600">You may qualify for a higher band. Answer: {report.expectedAward.higherTierNeeds.join(", ")}.</p>
              )}
            </div>
          )}

          <h3 className="mt-5 text-sm font-semibold text-slate-900">Criterion by criterion</h3>
          <div className="mt-2"><CriteriaList node={report.criteria} /></div>

          {report.estimates.length > 0 && (
            <p className="mt-3 text-xs text-slate-500">Your grade was converted to a 0–100 scale as an estimate. Providers that state rules in CGPA or GPA may decide differently.</p>
          )}
          {report.nextSteps && (
            <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm">
              <p className="font-semibold text-slate-900">How to apply</p>
              <p className="mt-0.5 text-slate-700">{report.nextSteps}</p>
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <SaveToTracker item={{ id: targetId, slug, kind, title, closesAt }} />
            <button type="button" className="btn-secondary" onClick={saveToProfile} disabled={saved}>{saved ? "Saved to profile ✓" : "Save answers to my profile"}</button>
          </div>
          <p className="mt-4 text-xs text-slate-500">{report.disclaimer}</p>
        </div>
      )}
    </section>
  );
}
