/**
 * Criteria dictionary (design doc §6.3). Every attribute a rule can use is
 * defined here. The checker reads it to build questions, so a new criterion
 * works in rules, the checker and the profile at once. Admin-defined criteria
 * use the "custom." prefix and are rows in attribute_definitions.
 */
import { LEVELS } from "@sw/domain";
import { EXAMS } from "@sw/scores";

export type AttributeType = "number" | "enum" | "set" | "boolean" | "money" | "grade";

export interface Option {
  value: string;
  label: string;
}

export interface AttributeDefinition {
  key: string;
  type: AttributeType;
  label: string;
  question: string;
  help?: string;
  allowedValues?: Option[];
  min?: number;
  max?: number;
  step?: number;
  /** Optional, sensitive details: asked only when a rule needs them. */
  sensitive?: boolean;
  builtIn: boolean;
  group: "About you" | "Study plans" | "Marks" | "Exams" | "Finances" | "Other";
}

export const COUNTRIES: Option[] = [
  { value: "IN", label: "India" },
  { value: "US", label: "United States" },
  { value: "GB", label: "United Kingdom" },
  { value: "CA", label: "Canada" },
  { value: "AU", label: "Australia" },
  { value: "DE", label: "Germany" },
  { value: "IE", label: "Ireland" },
  { value: "NZ", label: "New Zealand" },
  { value: "SG", label: "Singapore" },
  { value: "AE", label: "United Arab Emirates" },
  { value: "NP", label: "Nepal" },
  { value: "BD", label: "Bangladesh" },
];

/** ISO 3166-2:IN codes for states and union territories. */
export const INDIAN_STATES: Option[] = [
  ["AP", "Andhra Pradesh"], ["AR", "Arunachal Pradesh"], ["AS", "Assam"], ["BR", "Bihar"],
  ["CT", "Chhattisgarh"], ["GA", "Goa"], ["GJ", "Gujarat"], ["HR", "Haryana"],
  ["HP", "Himachal Pradesh"], ["JH", "Jharkhand"], ["KA", "Karnataka"], ["KL", "Kerala"],
  ["MP", "Madhya Pradesh"], ["MH", "Maharashtra"], ["MN", "Manipur"], ["ML", "Meghalaya"],
  ["MZ", "Mizoram"], ["NL", "Nagaland"], ["OR", "Odisha"], ["PB", "Punjab"],
  ["RJ", "Rajasthan"], ["SK", "Sikkim"], ["TN", "Tamil Nadu"], ["TG", "Telangana"],
  ["TR", "Tripura"], ["UP", "Uttar Pradesh"], ["UK", "Uttarakhand"], ["WB", "West Bengal"],
  ["AN", "Andaman and Nicobar Islands"], ["CH", "Chandigarh"], ["DH", "Dadra and Nagar Haveli and Daman and Diu"],
  ["DL", "Delhi"], ["JK", "Jammu and Kashmir"], ["LA", "Ladakh"], ["LD", "Lakshadweep"], ["PY", "Puducherry"],
].map(([value, label]) => ({ value, label }));

export const FIELDS: Option[] = [
  ["ENGINEERING", "Engineering & Technology"], ["COMPUTER_SCIENCE", "Computer Science"],
  ["MEDICINE", "Medicine & Health"], ["SCIENCE", "Natural Sciences"], ["COMMERCE", "Commerce & Finance"],
  ["MANAGEMENT", "Management / MBA"], ["LAW", "Law"], ["ARTS", "Arts & Humanities"],
  ["DESIGN", "Design & Architecture"], ["EDUCATION", "Education"], ["AGRICULTURE", "Agriculture"],
  ["PHARMACY", "Pharmacy"],
].map(([value, label]) => ({ value, label }));

const LEVEL_LABELS: Record<string, string> = {
  SCHOOL: "School (Class 11–12)",
  DIPLOMA: "Diploma",
  BACHELOR: "Bachelor's / UG",
  MASTER: "Master's / PG",
  PHD: "PhD / Doctoral",
};
export const LEVEL_OPTIONS: Option[] = LEVELS.map((l) => ({ value: l, label: LEVEL_LABELS[l] }));

const BUILT_IN: AttributeDefinition[] = [
  { key: "nationalities", type: "set", label: "Nationality", question: "What is your nationality?", allowedValues: COUNTRIES, builtIn: true, group: "About you" },
  { key: "residenceCountry", type: "enum", label: "Country of residence", question: "Which country do you live in?", allowedValues: COUNTRIES, builtIn: true, group: "About you" },
  { key: "homeState", type: "enum", label: "Home state (India)", question: "Which Indian state or UT are you domiciled in?", allowedValues: INDIAN_STATES, builtIn: true, group: "About you" },
  { key: "currentLevel", type: "enum", label: "Current level", question: "What are you studying now?", allowedValues: LEVEL_OPTIONS, builtIn: true, group: "Study plans" },
  { key: "targetLevel", type: "enum", label: "Level you want to study", question: "Which level do you want to study next?", allowedValues: LEVEL_OPTIONS, builtIn: true, group: "Study plans" },
  { key: "targetCountries", type: "set", label: "Countries you want to study in", question: "Where do you want to study?", allowedValues: COUNTRIES, builtIn: true, group: "Study plans" },
  { key: "field", type: "set", label: "Field of study", question: "Which fields do you want to study?", allowedValues: FIELDS, builtIn: true, group: "Study plans" },
  { key: "admittedTo", type: "set", label: "Admitted to", question: "Have you been offered admission to any of these?", builtIn: true, group: "Study plans" },
  { key: "enrolledAt", type: "set", label: "Enrolled at", question: "Are you enrolled at any of these?", builtIn: true, group: "Study plans" },
  { key: "class10.score100", type: "grade", label: "Class 10 result", question: "What was your Class 10 result?", builtIn: true, group: "Marks" },
  { key: "class12.score100", type: "grade", label: "Class 12 result", question: "What was your Class 12 result (or expected result)?", builtIn: true, group: "Marks" },
  { key: "ug.score100", type: "grade", label: "Undergraduate result", question: "What is your undergraduate result?", builtIn: true, group: "Marks" },
  { key: "ug.cgpa", type: "number", label: "Undergraduate CGPA (on 10)", question: "What is your undergraduate CGPA on a 10-point scale?", min: 0, max: 10, step: 0.01, builtIn: true, group: "Marks" },
  { key: "householdIncome", type: "money", label: "Annual household income", question: "What is your family's total annual income?", help: "Used only for need-based awards. Not stored for guest checks.", sensitive: true, builtIn: true, group: "Finances" },
  { key: "gender", type: "enum", label: "Gender", question: "What is your gender?", allowedValues: [{ value: "FEMALE", label: "Female" }, { value: "MALE", label: "Male" }, { value: "NON_BINARY", label: "Non-binary" }, { value: "UNDISCLOSED", label: "Prefer not to say" }], sensitive: true, builtIn: true, group: "About you" },
  { key: "category", type: "enum", label: "Category", question: "Which reservation category applies to you (India)?", allowedValues: [{ value: "GEN", label: "General" }, { value: "EWS", label: "EWS" }, { value: "OBC_NCL", label: "OBC (non-creamy layer)" }, { value: "SC", label: "SC" }, { value: "ST", label: "ST" }], sensitive: true, builtIn: true, group: "About you" },
  { key: "hasDisability", type: "boolean", label: "Person with disability", question: "Do you have a certified disability (40% or more)?", sensitive: true, builtIn: true, group: "About you" },
  { key: "firstGeneration", type: "boolean", label: "First-generation student", question: "Will you be the first in your family to attend university?", builtIn: true, group: "About you" },
];

const METRIC_LABEL: Record<string, string> = {
  score: "score",
  percentile: "percentile",
  rank: "rank (CRL)",
  categoryRank: "category rank",
  overall: "overall band",
  total: "total score",
};

function examDefinitions(): AttributeDefinition[] {
  return EXAMS.flatMap((e) =>
    Object.entries(e.metrics).map(([metric, range]) => ({
      key: `exam.${e.id}.${metric}`,
      type: "number" as const,
      label: `${e.name} ${METRIC_LABEL[metric] ?? metric}`,
      question: `What is your ${e.name} ${METRIC_LABEL[metric] ?? metric}?`,
      help: "Leave blank if you have not taken this exam.",
      min: range!.min,
      max: range!.max,
      step: range!.step ?? 1,
      builtIn: true,
      group: "Exams" as const,
    })),
  );
}

export class AttributeDictionary {
  private readonly defs = new Map<string, AttributeDefinition>();

  constructor(custom: AttributeDefinition[] = []) {
    for (const d of [...BUILT_IN, ...examDefinitions()]) this.defs.set(d.key, d);
    for (const d of custom) this.define(d);
  }

  /** Admins add criteria without code (POST /api/v1/admin/attributes). */
  define(def: Omit<AttributeDefinition, "builtIn" | "group"> & { group?: AttributeDefinition["group"] }): AttributeDefinition {
    if (!def.key.startsWith("custom.")) throw new Error("Admin-defined criteria must use the custom. prefix");
    if (this.defs.has(def.key)) throw new Error(`Criterion ${def.key} already exists`);
    const full: AttributeDefinition = { group: "Other", ...def, builtIn: false };
    this.defs.set(full.key, full);
    return full;
  }

  get(key: string): AttributeDefinition | undefined {
    return this.defs.get(key);
  }

  all(): AttributeDefinition[] {
    return [...this.defs.values()];
  }

  label(key: string): string {
    return this.defs.get(key)?.label ?? key;
  }

  valueLabel(key: string, value: string): string {
    return this.defs.get(key)?.allowedValues?.find((o) => o.value === value)?.label ?? value;
  }
}
