"use client";
import { useState } from "react";

const EXAMPLE_RULE = {
  type: "allOf",
  children: [
    { type: "inSet", attr: "homeState", values: ["MH"] },
    { type: "range", attr: "class12.score100", min: 80 },
    { type: "moneyMax", attr: "householdIncome", max: { amount: 800000, currency: "INR" } },
  ],
};
const EXAMPLE_AWARD = {
  tiers: [
    { when: { type: "range", attr: "class12.score100", min: 95 }, benefit: { type: "TUITION_WAIVER", percent: 100 } },
    { when: { type: "range", attr: "class12.score100", min: 80 }, benefit: { type: "CASH", amount: { amount: 25000, currency: "INR" }, period: "YEARLY" } },
  ],
};
const EXAMPLE_PROFILES = [
  { name: "Should pass: 96% MH", expect: "ELIGIBLE", answers: { homeState: "MH", "class12.score100": 96, householdIncome: { amount: 300000, currency: "INR" } } },
  { name: "Should fail: wrong state", expect: "NOT_ELIGIBLE", answers: { homeState: "KA", "class12.score100": 96, householdIncome: { amount: 300000, currency: "INR" } } },
  { name: "Should need info: no income", expect: "NEEDS_INFO", answers: { homeState: "MH", "class12.score100": 85 } },
];

interface DryRunResult {
  valid: boolean;
  error?: string;
  questions?: Array<{ key: string; question: string }>;
  requiredExams?: string[];
  results?: Array<{ name: string; expected: string | null; verdict: string; ok: boolean | null; award: string | null; failed: string[]; missing: string[] }>;
  allPassed?: boolean;
}

/** No-code-ish rule testing: every published rule needs profiles that must pass and must fail (design doc §4). */
export function RuleDryRun() {
  const [rule, setRule] = useState(JSON.stringify(EXAMPLE_RULE, null, 2));
  const [award, setAward] = useState(JSON.stringify(EXAMPLE_AWARD, null, 2));
  const [profiles, setProfiles] = useState(JSON.stringify(EXAMPLE_PROFILES, null, 2));
  const [res, setRes] = useState<DryRunResult | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function run() {
    setErr(null);
    let body: unknown;
    try {
      body = { rule: JSON.parse(rule), award: award.trim() ? JSON.parse(award) : undefined, profiles: JSON.parse(profiles) };
    } catch (e) {
      setErr(`Invalid JSON: ${(e as Error).message}`);
      return;
    }
    const r = await fetch("/api/v1/admin/rules/dry-run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json();
    setRes(d);
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        {[["Eligibility rule", rule, setRule], ["Award bands (optional)", award, setAward], ["Test profiles", profiles, setProfiles]].map(([label, val, set]) => (
          <label key={label as string} className="block">
            <span className="label">{label as string}</span>
            <textarea className="input h-80 font-mono text-xs" spellCheck={false} value={val as string} onChange={(e) => (set as (v: string) => void)(e.target.value)} />
          </label>
        ))}
      </div>
      <button className="btn-primary" onClick={run}>Run dry run</button>
      {err && <p className="text-sm text-rose-700">{err}</p>}
      {res && !res.valid && <p className="text-sm font-medium text-rose-700">Rule is invalid: {res.error}</p>}
      {res?.valid && (
        <div className="card p-5">
          <p className={`font-semibold ${res.allPassed ? "text-emerald-700" : "text-rose-700"}`}>{res.allPassed ? "All test profiles behaved as expected ✓" : "Some test profiles did not behave as expected ✗"}</p>
          <p className="muted mt-1">Checker will ask: {res.questions?.map((q) => q.key).join(", ")}. Exams required in every branch: {res.requiredExams?.join(", ") || "none"}.</p>
          <table className="mt-3 w-full text-sm">
            <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Profile</th><th>Expected</th><th>Got</th><th>Award</th><th>Notes</th></tr></thead>
            <tbody>
              {res.results?.map((r) => (
                <tr key={r.name} className="border-b border-slate-100 last:border-0">
                  <td className="py-2 pr-2">{r.ok === false ? "✗ " : r.ok ? "✓ " : ""}{r.name}</td>
                  <td>{r.expected ?? "—"}</td>
                  <td className="font-medium">{r.verdict}</td>
                  <td>{r.award ?? "—"}</td>
                  <td className="text-xs text-slate-500">{[...r.failed.map((f) => `failed: ${f}`), ...r.missing.map((m) => `missing: ${m}`)].join("; ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
