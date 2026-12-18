import type { ExchangeRateProvider, Money } from "@sw/domain";

/** Three-valued logic: an unanswered question gives UNKNOWN, never a false "not eligible". */
export type Outcome = "PASS" | "FAIL" | "UNKNOWN";

export type AttrValue = number | string | boolean | string[] | Money;
export type AttributeMap = Record<string, AttrValue>;

// ---------------------------------------------------------------- Rule JSON (stored in opportunity_versions.rules)

interface RuleBase {
  /** Optional editor-written description that replaces the generated one. */
  label?: string;
}

export type RangeRuleJson = RuleBase & { type: "range"; attr: string; min?: number; max?: number };
export type InSetRuleJson = RuleBase & { type: "inSet"; attr: string; values: string[] };
export type EqualsRuleJson = RuleBase & { type: "equals"; attr: string; value: string | number | boolean };
export type ExamRankRuleJson = RuleBase & {
  type: "examRank";
  exam: string;
  maxRank: number;
  /** CRL = common rank list; CATEGORY = category rank where applicable. */
  rankType?: "CRL" | "CATEGORY";
};
export type MoneyMaxRuleJson = RuleBase & { type: "moneyMax"; attr: string; max: Money };
export type AllOfRuleJson = RuleBase & { type: "allOf"; children: RuleJson[] };
export type AnyOfRuleJson = RuleBase & { type: "anyOf"; children: RuleJson[] };
export type AtLeastNOfRuleJson = RuleBase & { type: "atLeastNOf"; n: number; children: RuleJson[] };

export type RuleJson =
  | RangeRuleJson
  | InSetRuleJson
  | EqualsRuleJson
  | ExamRankRuleJson
  | MoneyMaxRuleJson
  | AllOfRuleJson
  | AnyOfRuleJson
  | AtLeastNOfRuleJson;

// ---------------------------------------------------------------- Evaluation

export interface Describer {
  /** Human label for an attribute key. */
  attrLabel(key: string): string;
  /** Human label for a value of an attribute (enum value, institution id …). */
  valueLabel(key: string, value: string): string;
}

export interface EvalContext {
  attrs: AttributeMap;
  now: Date;
  fx: ExchangeRateProvider;
  describer: Describer;
}

export interface LeafResult {
  kind: "leaf";
  ruleType: string;
  attr: string;
  text: string;
  outcome: Outcome;
  studentValue: string | null;
  required: string;
  /** For a near miss: how far off the student is, e.g. "0.5 short". */
  gap?: string;
}

export interface GroupResult {
  kind: "group";
  mode: "ALL" | "ANY" | "AT_LEAST";
  n?: number;
  text: string;
  outcome: Outcome;
  children: EvalResult[];
}

export type EvalResult = (LeafResult | GroupResult) & {
  /** Attributes whose answers would resolve an UNKNOWN outcome. */
  missing: string[];
};

export interface Rule {
  readonly type: string;
  evaluate(ctx: EvalContext): EvalResult;
  /** Every attribute this rule reads, in order. */
  attributes(): string[];
  /** Exams the student must have taken for this rule to possibly pass. */
  requiredExams(): string[];
  /** Values this rule mentions for an attribute (used to build set questions). */
  valuesFor(attr: string): string[];
  toJSON(): RuleJson;
}

export function leaves(r: EvalResult): LeafResult[] {
  return r.kind === "leaf" ? [r] : r.children.flatMap(leaves);
}
