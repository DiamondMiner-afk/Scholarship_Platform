"use client";
import Link from "next/link";
import { useState } from "react";
import { COUNTRIES, emptyProfile, FIELDS, INDIAN_STATES, LEVEL_OPTIONS, type AcademicLevel, type AttributeDefinition, type ExamResult, type Option, type StudentProfile } from "@sw/eligibility";
import type { ExamInfo, GradeSystemInfo } from "@sw/scores";
import { useProfile } from "@/lib/store";
import { CURRENCIES } from "./QuestionField";
import { applyResume, ResumeUpload } from "./ResumeUpload";

interface Props {
  gradeSystems: GradeSystemInfo[];
  exams: ExamInfo[];
  programs: Option[];
  customAttributes: AttributeDefinition[];
}

const LEVELS: Array<{ level: AcademicLevel; label: string }> = [
  { level: "class10", label: "Class 10" },
  { level: "class12", label: "Class 12 (or expected)" },
  { level: "ug", label: "Undergraduate degree (if any)" },
];

const METRIC_LABEL: Record<string, string> = { score: "Score", percentile: "Percentile", rank: "Rank (CRL)", categoryRank: "Category rank", overall: "Overall", total: "Total" };

export function ProfileForm(props: Props) {
  const [stored, setStored, hydrated] = useProfile();
  if (!hydrated) return <div className="card p-8 text-center text-sm text-slate-500">Loading your profile…</div>;
  return <Form {...props} initial={stored} onSave={setStored} />;
}

function Form({ gradeSystems, exams, programs, customAttributes, initial, onSave }: Props & { initial: StudentProfile; onSave: (p: StudentProfile) => void }) {
  const [p, setP] = useState<StudentProfile>(initial);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [dirty, setDirty] = useState(false);
  const update = (patch: Partial<StudentProfile>) => { setP((prev) => ({ ...prev, ...patch })); setDirty(true); };

  const record = (level: AcademicLevel) => p.academicRecords.find((r) => r.level === level);
  const setRecord = (level: AcademicLevel, patch: Partial<{ system: string; raw: string; board: string; year: number | undefined }>) => {
    const cur = record(level) ?? { level, system: "PERCENTAGE", raw: "" };
    const next = { ...cur, ...patch };
    update({ academicRecords: [...p.academicRecords.filter((r) => r.level !== level), ...(next.raw === "" && !patch.system ? [] : [next])] });
  };
  const setExam = (i: number, e: ExamResult) => update({ examResults: p.examResults.map((x, j) => (j === i ? e : x)) });

  function persist() {
    const cleaned: StudentProfile = { ...p, academicRecords: p.academicRecords.filter((r) => r.raw !== ""), examResults: p.examResults.filter((x) => x.exam) };
    onSave(cleaned);
    setP(cleaned);
    setSavedAt(new Date());
    setDirty(false);
  }
  function save(e: React.FormEvent) {
    e.preventDefault();
    persist();
  }

  return (
    <div className="space-y-6">
      <ResumeUpload onApply={(found, accepted) => update(applyResume(p, found, accepted))} />

      <form onSubmit={save} className="space-y-6">
        <Section title="About you">
          <Grid>
            <Field label="Name (optional)"><input className="input" value={p.name ?? ""} onChange={(e) => update({ name: e.target.value })} /></Field>
            <Field label="Country of residence"><Select value={p.residenceCountry} options={COUNTRIES} onChange={(v) => update({ residenceCountry: v })} /></Field>
            <Field label="Home state (India)" help="Your domicile state, for state scholarships."><Select value={p.homeState} options={INDIAN_STATES} onChange={(v) => update({ homeState: v })} /></Field>
          </Grid>
          <Chips label="Nationality" options={COUNTRIES} value={p.nationalities} onChange={(v) => update({ nationalities: v })} />
        </Section>

        <Section title="Study plans">
          <Grid>
            <Field label="What are you studying now?"><Select value={p.currentLevel} options={LEVEL_OPTIONS} onChange={(v) => update({ currentLevel: v as StudentProfile["currentLevel"] })} /></Field>
            <Field label="Level you want to study next"><Select value={p.targetLevel} options={LEVEL_OPTIONS} onChange={(v) => update({ targetLevel: v as StudentProfile["targetLevel"] })} /></Field>
            <Field label="Show award values in"><Select value={p.currency ?? "INR"} options={CURRENCIES.map((c) => ({ value: c, label: c }))} onChange={(v) => update({ currency: v })} /></Field>
          </Grid>
          <Chips label="Where do you want to study?" help="Leave empty to see everything." options={COUNTRIES} value={p.targetCountries} onChange={(v) => update({ targetCountries: v })} />
          <Chips label="Fields of interest" options={FIELDS} value={p.fields} onChange={(v) => update({ fields: v })} />
          <Chips label="Admission offers you already have" help="Some scholarships are only for students admitted to a program." options={programs} value={p.admittedTo} onChange={(v) => update({ admittedTo: v })} />
        </Section>

        <Section title="Marks" intro="Enter results exactly as on your marksheet. We convert them for comparison and keep your original.">
          {LEVELS.map(({ level, label }) => {
            const r = record(level);
            const sys = gradeSystems.find((g) => g.id === (r?.system ?? "PERCENTAGE"));
            return (
              <div key={level} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_100px]">
                <Field label={`${label}: grading system`}>
                  <select className="input" value={r?.system ?? "PERCENTAGE"} onChange={(e) => setRecord(level, { system: e.target.value })}>
                    {gradeSystems.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
                  </select>
                </Field>
                <Field label="Result"><input className="input" placeholder={sys?.placeholder} value={r?.raw ?? ""} onChange={(e) => setRecord(level, { raw: e.target.value })} /></Field>
                <Field label="Board / university"><input className="input" value={r?.board ?? ""} onChange={(e) => setRecord(level, { board: e.target.value })} disabled={!r} /></Field>
                <Field label="Year"><input className="input" type="number" min={1990} max={2035} value={r?.year ?? ""} onChange={(e) => setRecord(level, { year: e.target.value ? Number(e.target.value) : undefined })} disabled={!r} /></Field>
              </div>
            );
          })}
        </Section>

        <Section title="Entrance and language exams" intro="Add only the exams you have taken.">
          {p.examResults.map((e, i) => {
            const info = exams.find((x) => x.id === e.exam);
            return (
              <div key={i} className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 p-3">
                <Field label="Exam" className="min-w-48 flex-1">
                  <select className="input" value={e.exam} onChange={(ev) => setExam(i, { exam: ev.target.value })}>
                    <option value="">Select…</option>
                    {exams.map((x) => <option key={x.id} value={x.id} disabled={x.id !== e.exam && p.examResults.some((r) => r.exam === x.id)}>{x.name}</option>)}
                  </select>
                </Field>
                {info && Object.entries(info.metrics).map(([m, range]) => (
                  <Field key={m} label={METRIC_LABEL[m] ?? m} className="w-36">
                    <input className="input" type="number" min={range!.min} max={range!.max} step={range!.step ?? 1}
                      value={(e as unknown as Record<string, number | undefined>)[m] ?? ""}
                      onChange={(ev) => setExam(i, { ...e, [m]: ev.target.value === "" ? undefined : Number(ev.target.value) })} />
                  </Field>
                ))}
                <button type="button" className="btn-ghost text-rose-700 hover:bg-rose-50" onClick={() => update({ examResults: p.examResults.filter((_, j) => j !== i) })}>Remove</button>
              </div>
            );
          })}
          <button type="button" className="btn-secondary" onClick={() => update({ examResults: [...p.examResults, { exam: "" }] })}>+ Add an exam</button>
        </Section>

        <Section title="Optional details" intro="Only used when a scholarship needs them (for example need-based or targeted awards). Leave blank if you prefer.">
          <Grid>
            <Field label="Annual household income">
              <div className="flex gap-2">
                <input className="input" type="number" min={0} value={p.householdIncome?.amount ?? ""}
                  onChange={(e) => update({ householdIncome: e.target.value === "" ? undefined : { amount: Number(e.target.value), currency: p.householdIncome?.currency ?? "INR" } })} />
                <select aria-label="Currency" className="input w-24" value={p.householdIncome?.currency ?? "INR"}
                  onChange={(e) => update({ householdIncome: { amount: p.householdIncome?.amount ?? 0, currency: e.target.value } })}>
                  {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </Field>
            <Field label="Gender"><Select value={p.gender} options={[{ value: "FEMALE", label: "Female" }, { value: "MALE", label: "Male" }, { value: "NON_BINARY", label: "Non-binary" }, { value: "UNDISCLOSED", label: "Prefer not to say" }]} onChange={(v) => update({ gender: v })} /></Field>
            <Field label="Category (India)"><Select value={p.category} options={[{ value: "GEN", label: "General" }, { value: "EWS", label: "EWS" }, { value: "OBC_NCL", label: "OBC (NCL)" }, { value: "SC", label: "SC" }, { value: "ST", label: "ST" }]} onChange={(v) => update({ category: v })} /></Field>
            <YesNo label="Certified disability (40% or more)?" value={p.hasDisability} onChange={(v) => update({ hasDisability: v })} />
            <YesNo label="First in your family to attend university?" value={p.firstGeneration} onChange={(v) => update({ firstGeneration: v })} />
            {customAttributes.filter((a) => a.type === "boolean").map((a) => (
              <YesNo key={a.key} label={a.question} value={p.custom[a.key] as boolean | undefined} onChange={(v) => update({ custom: { ...p.custom, [a.key]: v as boolean } })} />
            ))}
          </Grid>
        </Section>

        <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
          <button className="btn-primary">Save profile</button>
          <Link href="/matches" className="btn-secondary" onClick={() => { if (dirty) persist(); }}>
            See my matches →
          </Link>
          <span className="text-xs text-slate-500" aria-live="polite">
            {savedAt && !dirty ? `Saved ${savedAt.toLocaleTimeString()} in this browser.` : dirty ? "Unsaved changes" : "Stored only in this browser."}
          </span>
          <button type="button" className="ml-auto text-xs text-slate-500 underline hover:text-rose-700"
            onClick={() => { if (confirm("Clear your profile from this browser?")) { const empty = emptyProfile(); onSave(empty); setP(empty); setDirty(false); } }}>
            Clear profile
          </button>
        </div>
      </form>
    </div>
  );
}

function Section({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className="card space-y-4 p-5">
      <div><h2 className="h2">{title}</h2>{intro && <p className="muted mt-0.5">{intro}</p>}</div>
      {children}
    </section>
  );
}

const Grid = ({ children }: { children: React.ReactNode }) => <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;

function Field({ label, help, children, className = "" }: { label: string; help?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
      {help && <span className="help block">{help}</span>}
    </label>
  );
}

function Select({ value, options, onChange }: { value?: string; options: Option[]; onChange: (v: string | undefined) => void }) {
  return (
    <select className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)}>
      <option value="">Select…</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

function Chips({ label, help, options, value, onChange }: { label: string; help?: string; options: Option[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <button type="button" key={o.value} aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o.value) : [...value, o.value])}
              className={`rounded-full border px-3 py-1 text-sm ${on ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"}`}>
              {o.label}
            </button>
          );
        })}
      </div>
      {help && <p className="help">{help}</p>}
    </fieldset>
  );
}

function YesNo({ label, value, onChange }: { label: string; value?: boolean; onChange: (v: boolean | undefined) => void }) {
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="flex gap-2">
        {([[true, "Yes"], [false, "No"], [undefined, "Skip"]] as const).map(([v, l]) => (
          <button type="button" key={l} aria-pressed={value === v} onClick={() => onChange(v)}
            className={`rounded-lg border px-3 py-1.5 text-sm ${value === v ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700"}`}>
            {l}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
