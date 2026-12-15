/**
 * Input shaping for API requests: profiles and answers arrive from the browser
 * and are never trusted as typed.
 */
import { LEVELS, type Level } from "@sw/domain";
import { emptyProfile, type AcademicRecord, type ExamResult, type StudentProfile } from "@sw/eligibility";

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : undefined);
const strArr = (v: unknown, max = 50) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, max).map((x) => x.slice(0, 100)) : []);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);
const bool = (v: unknown) => (typeof v === "boolean" ? v : undefined);
const level = (v: unknown): Level | undefined => (LEVELS.includes(v as Level) ? (v as Level) : undefined);

export function sanitizeProfile(input: unknown): StudentProfile {
  const p = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const income = p.householdIncome as Record<string, unknown> | undefined;
  const incomeAmount = num(income?.amount);
  return {
    ...emptyProfile(),
    name: str(p.name, 100),
    nationalities: strArr(p.nationalities),
    residenceCountry: str(p.residenceCountry, 2),
    homeState: str(p.homeState, 3),
    currentLevel: level(p.currentLevel),
    targetLevel: level(p.targetLevel),
    targetCountries: strArr(p.targetCountries),
    fields: strArr(p.fields),
    householdIncome: incomeAmount !== undefined && incomeAmount >= 0 ? { amount: incomeAmount, currency: str(income?.currency, 3) || "INR" } : undefined,
    gender: str(p.gender, 20),
    category: str(p.category, 20),
    hasDisability: bool(p.hasDisability),
    firstGeneration: bool(p.firstGeneration),
    academicRecords: (Array.isArray(p.academicRecords) ? p.academicRecords : [])
      .slice(0, 10)
      .map((r: Record<string, unknown>) => ({
        level: r.level as AcademicRecord["level"],
        system: str(r.system, 20) ?? "PERCENTAGE",
        raw: str(r.raw, 20) ?? "",
        board: str(r.board, 100),
        year: num(r.year),
      }))
      .filter((r) => ["class10", "class12", "ug"].includes(r.level) && r.raw !== ""),
    examResults: (Array.isArray(p.examResults) ? p.examResults : [])
      .slice(0, 30)
      .map((e: Record<string, unknown>) => {
        const out: ExamResult = { exam: str(e.exam, 30) ?? "" };
        for (const k of ["score", "percentile", "rank", "categoryRank", "overall", "total", "year"] as const) {
          const v = num(e[k]);
          if (v !== undefined) out[k] = v;
        }
        return out;
      })
      .filter((e) => /^[A-Z0-9_]+$/.test(e.exam)),
    admittedTo: strArr(p.admittedTo),
    custom: Object.fromEntries(
      Object.entries((typeof p.custom === "object" && p.custom) || {})
        .filter(([k, v]) => k.startsWith("custom.") && ["string", "number", "boolean"].includes(typeof v))
        .slice(0, 50),
    ) as StudentProfile["custom"],
    currency: str(p.currency, 3),
  };
}

/** Checker answers: a flat map of attribute key → value. */
export function sanitizeAnswers(input: unknown): Record<string, unknown> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input).slice(0, 100)) {
    if (!/^[A-Za-z0-9_.]{1,80}$/.test(k)) continue;
    out[k] = v;
  }
  return out;
}
