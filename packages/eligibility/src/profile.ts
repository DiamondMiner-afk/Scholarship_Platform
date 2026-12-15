/**
 * Student profile (design doc §2.3) and its conversion to the flat attribute
 * map rules read. Results are kept in their original form; converters add
 * score100 values next to them.
 */
import { isMoney, money, type Level, type Money } from "@sw/domain";
import { defaultGradeConverters, examById, InvalidGradeError, type GradeConverterRegistry, type GradeSystemId } from "@sw/scores";
import type { AttributeDictionary } from "./dictionary";
import type { AttributeMap, AttrValue } from "./types";

export type AcademicLevel = "class10" | "class12" | "ug";

export interface AcademicRecord {
  level: AcademicLevel;
  system: GradeSystemId;
  raw: string;
  board?: string;
  year?: number;
}

export interface ExamResult {
  exam: string;
  score?: number;
  percentile?: number;
  rank?: number;
  categoryRank?: number;
  overall?: number;
  total?: number;
  year?: number;
}

export interface StudentProfile {
  name?: string;
  nationalities: string[];
  residenceCountry?: string;
  homeState?: string;
  currentLevel?: Level;
  targetLevel?: Level;
  targetCountries: string[];
  fields: string[];
  householdIncome?: Money;
  gender?: string;
  category?: string;
  hasDisability?: boolean;
  firstGeneration?: boolean;
  academicRecords: AcademicRecord[];
  examResults: ExamResult[];
  admittedTo: string[];
  custom: Record<string, AttrValue>;
  /** Preferred currency for showing award values. */
  currency?: string;
}

export function emptyProfile(): StudentProfile {
  return {
    nationalities: [],
    targetCountries: [],
    fields: [],
    academicRecords: [],
    examResults: [],
    admittedTo: [],
    custom: {},
  };
}

/** A grade answer as the checker form sends it, before conversion. */
export interface GradeAnswer {
  system: GradeSystemId;
  raw: string;
}

function isGradeAnswer(v: unknown): v is GradeAnswer {
  return typeof v === "object" && v !== null && "system" in v && "raw" in v;
}

export interface NormaliseResult {
  attrs: AttributeMap;
  errors: Array<{ key: string; message: string }>;
  /** Attributes whose value came from an estimated conversion. */
  estimates: string[];
}

/**
 * Turns loosely typed answers (from a form, the profile or the API) into a
 * typed AttributeMap using the dictionary, converting grades to score100.
 */
export function normaliseAnswers(
  answers: Record<string, unknown>,
  dict: AttributeDictionary,
  grades: GradeConverterRegistry = defaultGradeConverters(),
): NormaliseResult {
  const attrs: AttributeMap = {};
  const errors: NormaliseResult["errors"] = [];
  const estimates: string[] = [];

  for (const [key, value] of Object.entries(answers)) {
    if (value === undefined || value === null || value === "") continue;
    const def = dict.get(key);
    try {
      if (isGradeAnswer(value)) {
        if (value.raw === "" || value.raw === undefined) continue;
        const conv = grades.get(value.system);
        const s = conv.toScore100(String(value.raw));
        const level = key.split(".")[0];
        attrs[`${level}.score100`] = s.value;
        if (s.estimate) estimates.push(`${level}.score100`);
        for (const [k, v] of Object.entries(conv.nativeAttributes(String(value.raw)))) attrs[`${level}.${k}`] = v;
        continue;
      }
      switch (def?.type) {
        case "number":
        case "grade": {
          const n = typeof value === "number" ? value : Number(value);
          if (!Number.isFinite(n)) throw new Error("must be a number");
          if (def.min !== undefined && n < def.min) throw new Error(`must be at least ${def.min}`);
          if (def.max !== undefined && n > def.max) throw new Error(`must be at most ${def.max}`);
          attrs[key] = n;
          break;
        }
        case "boolean":
          attrs[key] = value === true || value === "true" || value === "yes";
          break;
        case "money": {
          if (!isMoney(value) && !(typeof value === "object" && "amount" in (value as object))) throw new Error("needs amount and currency");
          const m = value as { amount: unknown; currency?: string };
          if (m.amount === "" || m.amount === undefined || m.amount === null) break;
          const amount = Number(m.amount);
          if (!Number.isFinite(amount) || amount < 0) throw new Error("must be a positive amount");
          attrs[key] = money(amount, m.currency || "INR");
          break;
        }
        case "set":
          attrs[key] = (Array.isArray(value) ? value : [value]).map(String).filter(Boolean);
          break;
        case "enum":
          if (def.allowedValues && !def.allowedValues.some((o) => o.value === value)) throw new Error("is not an allowed value");
          attrs[key] = String(value);
          break;
        default:
          // Unknown keys (e.g. custom criteria not yet defined) pass through as given.
          attrs[key] = value as AttrValue;
      }
    } catch (e) {
      const msg = e instanceof InvalidGradeError ? e.message : `${dict.label(key)} ${(e as Error).message}`;
      errors.push({ key, message: msg });
    }
  }
  return { attrs, errors, estimates };
}

/** Raw answers (pre-normalisation) built from a saved profile, to pre-fill the checker. */
export function profileToAnswers(p: StudentProfile): Record<string, unknown> {
  const a: Record<string, unknown> = {
    nationalities: p.nationalities,
    residenceCountry: p.residenceCountry,
    homeState: p.homeState,
    currentLevel: p.currentLevel,
    targetLevel: p.targetLevel,
    targetCountries: p.targetCountries,
    field: p.fields,
    householdIncome: p.householdIncome,
    gender: p.gender,
    category: p.category,
    hasDisability: p.hasDisability,
    firstGeneration: p.firstGeneration,
    admittedTo: p.admittedTo,
    ...p.custom,
  };
  for (const r of p.academicRecords) a[`${r.level}.score100`] = { system: r.system, raw: r.raw } satisfies GradeAnswer;
  for (const e of p.examResults) {
    const info = examById(e.exam);
    for (const metric of ["score", "percentile", "rank", "categoryRank", "overall", "total"] as const) {
      const v = e[metric];
      if (v !== undefined && v !== null && (!info || metric in info.metrics)) a[`exam.${e.exam}.${metric}`] = v;
    }
  }
  return a;
}

export function profileToAttributes(p: StudentProfile, dict: AttributeDictionary, grades?: GradeConverterRegistry): NormaliseResult {
  return normaliseAnswers(profileToAnswers(p), dict, grades);
}

/** Applies checker answers back onto a profile (for signed-in students who choose to save them). */
export function mergeAnswersIntoProfile(p: StudentProfile, answers: Record<string, unknown>): StudentProfile {
  const next: StudentProfile = structuredClone(p);
  for (const [key, value] of Object.entries(answers)) {
    if (value === undefined || value === "" || value === null) continue;
    const grade = /^(class10|class12|ug)\.score100$/.exec(key);
    const exam = /^exam\.([A-Z0-9_]+)\.(\w+)$/.exec(key);
    if (grade && isGradeAnswer(value)) {
      next.academicRecords = next.academicRecords.filter((r) => r.level !== grade[1]);
      next.academicRecords.push({ level: grade[1] as AcademicLevel, system: value.system, raw: String(value.raw) });
    } else if (exam) {
      const existing = next.examResults.find((e) => e.exam === exam[1]) ?? { exam: exam[1] };
      (existing as unknown as Record<string, number>)[exam[2]] = Number(value);
      next.examResults = [...next.examResults.filter((e) => e.exam !== exam[1]), existing];
    } else if (key === "field") {
      next.fields = (Array.isArray(value) ? value : [value]).map(String);
    } else if (key.startsWith("custom.")) {
      next.custom[key] = value as AttrValue;
    } else if (key in next || ["residenceCountry", "homeState", "currentLevel", "targetLevel", "householdIncome", "gender", "category", "hasDisability", "firstGeneration"].includes(key)) {
      (next as unknown as Record<string, unknown>)[key] = value;
    }
  }
  return next;
}
