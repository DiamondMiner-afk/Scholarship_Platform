"use client";
import type { Question } from "@sw/eligibility";

export const CURRENCIES = ["INR", "USD", "GBP", "EUR", "CAD", "AUD"];

interface Props {
  q: Question;
  value: unknown;
  onChange: (v: unknown) => void;
  highlight?: boolean;
  error?: string;
}

export function QuestionField({ q, value, onChange, highlight, error }: Props) {
  const id = `q-${q.key.replace(/\W/g, "-")}`;
  const ring = highlight ? "rounded-lg ring-2 ring-amber-300 ring-offset-2" : "";
  return (
    <div className={ring} data-question={q.key}>
      {q.type === "set" || q.type === "boolean" ? (
        <fieldset>
          <legend className="label">{q.question}</legend>
          <Control q={q} id={id} value={value} onChange={onChange} />
        </fieldset>
      ) : (
        <>
          <label htmlFor={id} className="label">{q.question}</label>
          <Control q={q} id={id} value={value} onChange={onChange} />
        </>
      )}
      {q.help && <p className="help">{q.help}</p>}
      {error && <p className="mt-1 text-xs font-medium text-rose-700">{error}</p>}
    </div>
  );
}

function Control({ q, id, value, onChange }: { q: Question; id: string; value: unknown; onChange: (v: unknown) => void }) {
  switch (q.type) {
    case "number":
      return (
        <input id={id} type="number" inputMode="decimal" className="input" min={q.min} max={q.max} step={q.step ?? "any"}
          value={value === undefined || value === null ? "" : String(value)}
          onChange={(e) => onChange(e.target.value === "" ? undefined : e.target.value)} />
      );
    case "enum":
      return (
        <select id={id} className="input" value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value || undefined)}>
          <option value="">Select…</option>
          {q.allowedValues?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    case "set": {
      const selected = Array.isArray(value) ? (value as string[]) : [];
      const toggle = (v: string) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
      if (!q.allowedValues?.length) return <p className="help">No options available.</p>;
      return (
        <div className="flex flex-wrap gap-2">
          {q.allowedValues.map((o) => {
            const on = selected.includes(o.value);
            return (
              <button type="button" key={o.value} aria-pressed={on} onClick={() => toggle(o.value)}
                className={`rounded-full border px-3 py-1 text-sm ${on ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"}`}>
                {o.label}
              </button>
            );
          })}
        </div>
      );
    }
    case "boolean":
      return (
        <div className="flex gap-2">
          {[["true", "Yes"], ["false", "No"]].map(([v, l]) => {
            const on = String(value) === v;
            return (
              <button type="button" key={v} aria-pressed={on} onClick={() => onChange(v === "true")}
                className={`rounded-lg border px-4 py-1.5 text-sm ${on ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"}`}>
                {l}
              </button>
            );
          })}
        </div>
      );
    case "money": {
      const m = (value as { amount?: string | number; currency?: string }) ?? {};
      return (
        <div className="flex gap-2">
          <input id={id} type="number" inputMode="numeric" min={0} className="input" placeholder="Amount"
            value={m.amount ?? ""} onChange={(e) => onChange(e.target.value === "" ? undefined : { amount: e.target.value, currency: m.currency ?? "INR" })} />
          <select aria-label="Currency" className="input w-28" value={m.currency ?? "INR"} onChange={(e) => onChange({ amount: m.amount ?? "", currency: e.target.value })}>
            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      );
    }
    case "grade": {
      const g = (value as { system?: string; raw?: string }) ?? {};
      const system = g.system ?? "PERCENTAGE";
      const info = q.gradeSystems?.find((s) => s.id === system);
      return (
        <div className="flex gap-2">
          <select aria-label="Grading system" className="input w-1/2" value={system} onChange={(e) => onChange({ system: e.target.value, raw: g.raw ?? "" })}>
            {q.gradeSystems?.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <input id={id} className="input w-1/2" placeholder={info?.placeholder} value={g.raw ?? ""}
            onChange={(e) => onChange(e.target.value === "" ? undefined : { system, raw: e.target.value })} />
        </div>
      );
    }
  }
}
