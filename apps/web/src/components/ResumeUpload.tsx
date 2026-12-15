"use client";
import { useState } from "react";
import type { StudentProfile } from "@sw/eligibility";
import type { ResumeParseResult } from "@sw/resume";

/** Merges what the resume parser found into the profile. Existing answers for other levels and exams are kept. */
export function applyResume(p: StudentProfile, found: Partial<StudentProfile>, accepted: Set<string>): StudentProfile {
  const next = structuredClone(p);
  for (const r of found.academicRecords ?? []) {
    if (!accepted.has(`${r.level}.score100`)) continue;
    next.academicRecords = [...next.academicRecords.filter((x) => x.level !== r.level), r];
  }
  for (const e of found.examResults ?? []) {
    const keys = Object.keys(e).filter((k) => k !== "exam" && k !== "year");
    if (!keys.some((k) => accepted.has(`exam.${e.exam}.${k}`))) continue;
    next.examResults = [...next.examResults.filter((x) => x.exam !== e.exam), e];
  }
  if (accepted.has("targetLevel")) {
    next.targetLevel = found.targetLevel ?? next.targetLevel;
    next.currentLevel = found.currentLevel ?? next.currentLevel;
  }
  if (accepted.has("field") && found.fields) next.fields = [...new Set([...next.fields, ...found.fields])];
  return next;
}

export function ResumeUpload({ onApply }: { onApply: (found: Partial<StudentProfile>, accepted: Set<string>) => void }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [result, setResult] = useState<ResumeParseResult | null>(null);
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const [applied, setApplied] = useState(false);

  async function upload(file: File) {
    setState("loading");
    setApplied(false);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch("/api/v1/resume/parse", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      setResult(data);
      setAccepted(new Set((data as ResumeParseResult).findings.map((f) => f.field)));
      setState("done");
    } catch (e) {
      setError((e as Error).message);
      setState("error");
    }
  }

  return (
    <section id="resume" className="card scroll-mt-20 p-5">
      <h2 className="h2">Start from your resume</h2>
      <p className="muted mt-1">Upload a PDF or text resume. We look for your marks, CGPA and exam scores and suggest them for your profile. You choose what to keep. The file is read once and not stored.</p>
      <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center hover:border-brand-500 hover:bg-brand-50">
        <span className="font-medium text-slate-900">{state === "loading" ? "Reading your resume…" : "Choose a file"}</span>
        <span className="text-xs text-slate-500">PDF or .txt, up to 5 MB</span>
        <input type="file" accept=".pdf,.txt,.md,application/pdf,text/plain" className="sr-only" disabled={state === "loading"}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
      </label>
      {state === "error" && <p role="alert" className="mt-3 text-sm font-medium text-rose-700">{error}</p>}

      {state === "done" && result && (
        <div className="mt-4" aria-live="polite">
          {result.findings.length > 0 ? (
            <>
              <p className="text-sm font-semibold text-slate-900">We found {result.findings.length} detail{result.findings.length === 1 ? "" : "s"}. Untick anything that&apos;s wrong:</p>
              <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {result.findings.map((f) => (
                  <li key={f.field} className="flex items-start gap-3 px-3 py-2">
                    <input type="checkbox" id={`rf-${f.field}`} className="mt-1 h-4 w-4" checked={accepted.has(f.field)}
                      onChange={(e) => setAccepted((s) => { const n = new Set(s); if (e.target.checked) n.add(f.field); else n.delete(f.field); return n; })} />
                    <label htmlFor={`rf-${f.field}`} className="text-sm">
                      <span className="font-medium text-slate-900">{f.label}: {f.value}</span>
                      <span className="block text-xs text-slate-500">From: &ldquo;{f.evidence.slice(0, 120)}&rdquo;</span>
                    </label>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn-primary mt-3" disabled={applied || accepted.size === 0} onClick={() => { onApply(result.profile, accepted); setApplied(true); }}>
                {applied ? "Added to your profile below ✓" : "Add to my profile"}
              </button>
            </>
          ) : null}
          {result.warnings.map((w) => <p key={w} className="mt-2 text-xs text-amber-800">{w}</p>)}
        </div>
      )}
    </section>
  );
}
