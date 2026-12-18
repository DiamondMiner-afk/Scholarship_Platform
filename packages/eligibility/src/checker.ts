/**
 * "Am I eligible?" checker (design doc §2.4, §6.5). Stateless: answers stay in
 * the request. Asks only the questions the item's rule uses and returns a
 * per-criterion report plus the award band the student falls in.
 */
import { StaticExchangeRates, type ExchangeRateProvider, type SourceRef } from "@sw/domain";
import { defaultGradeConverters, type GradeConverterRegistry, type GradeSystemInfo } from "@sw/scores";
import { AwardSchedule, type AwardResult, type AwardScheduleJson } from "./award";
import { AttributeDictionary, type AttributeDefinition, type Option } from "./dictionary";
import { normaliseAnswers } from "./profile";
import { defaultRuleRegistry, type RuleRegistry } from "./rules";
import { leaves, type AttributeMap, type Describer, type EvalContext, type EvalResult, type LeafResult, type Rule, type RuleJson } from "./types";

/** Anything the checker can answer for: a scholarship, a loan or a program's admission rule. */
export interface Checkable {
  id: string;
  kind: "SCHOLARSHIP" | "LOAN" | "PROGRAM";
  title: string;
  eligibility: RuleJson;
  award?: AwardScheduleJson;
  howToApply?: string;
  source?: SourceRef;
  lastVerifiedAt?: string;
  /** Shown with every result, e.g. "based on last year's cut-off; not a guarantee". */
  disclaimer?: string;
}

export interface Question extends AttributeDefinition {
  /** For grade questions: the grading systems a student can answer in. */
  gradeSystems?: GradeSystemInfo[];
}

export type Verdict = "ELIGIBLE" | "NOT_ELIGIBLE" | "NEEDS_INFO";

export interface CheckReport {
  targetId: string;
  title: string;
  verdict: Verdict;
  criteria: EvalResult;
  perCriterion: LeafResult[];
  /** For a near miss: the criteria that failed, with the gap. */
  nearMiss: LeafResult[] | null;
  expectedAward: AwardResult | null;
  missingQuestions: Question[];
  errors: Array<{ key: string; message: string }>;
  estimates: string[];
  nextSteps: string | null;
  source: SourceRef | null;
  lastVerifiedAt: string | null;
  disclaimer: string;
}

const DEFAULT_DISCLAIMER =
  "This result is based on the information you gave and our latest copy of the official rules. Always confirm on the official page before applying.";

export interface CheckerDeps {
  rules?: RuleRegistry;
  dictionary?: AttributeDictionary;
  grades?: GradeConverterRegistry;
  fx?: ExchangeRateProvider;
  /** Labels ids that appear as rule values (institutions, programs). */
  labelValue?: (attr: string, value: string) => string | undefined;
}

export class EligibilityChecker {
  readonly rules: RuleRegistry;
  readonly dictionary: AttributeDictionary;
  readonly grades: GradeConverterRegistry;
  readonly fx: ExchangeRateProvider;
  private readonly labelValue?: CheckerDeps["labelValue"];

  constructor(deps: CheckerDeps = {}) {
    this.rules = deps.rules ?? defaultRuleRegistry();
    this.dictionary = deps.dictionary ?? new AttributeDictionary();
    this.grades = deps.grades ?? defaultGradeConverters();
    this.fx = deps.fx ?? new StaticExchangeRates();
    this.labelValue = deps.labelValue;
  }

  describer(): Describer {
    return {
      attrLabel: (k) => this.dictionary.label(k),
      valueLabel: (k, v) => this.labelValue?.(k, v) ?? this.dictionary.valueLabel(k, v),
    };
  }

  context(attrs: AttributeMap, now = new Date()): EvalContext {
    return { attrs, now, fx: this.fx, describer: this.describer() };
  }

  build(json: RuleJson): Rule {
    return this.rules.build(json);
  }

  /** GET /check/{id}/questions — only what this item's rule and award bands use. */
  questions(target: Checkable): Question[] {
    const rule = this.build(target.eligibility);
    const award = target.award ? new AwardSchedule(target.award, this.rules) : null;
    const keys = [...new Set([...rule.attributes(), ...(award?.attributes() ?? [])])];
    return keys.map((k) => this.question(k, rule));
  }

  private question(key: string, rule?: Rule): Question {
    const def: AttributeDefinition = this.dictionary.get(key) ?? {
      key,
      type: "number",
      label: key,
      question: key,
      builtIn: false,
      group: "Other",
    };
    const q: Question = { ...def };
    if (def.type === "grade") q.gradeSystems = this.grades.systems();
    // Sets with open values (admittedTo, enrolledAt) are asked about the values the rule mentions.
    if (def.type === "set" && !def.allowedValues && rule) {
      q.allowedValues = rule.valuesFor(key).map<Option>((v) => ({ value: v, label: this.describer().valueLabel(key, v) }));
    }
    return q;
  }

  /** POST /check/{id} */
  check(target: Checkable, answers: Record<string, unknown>, now = new Date()): CheckReport {
    const rule = this.build(target.eligibility);
    const { attrs, errors, estimates } = normaliseAnswers(answers, this.dictionary, this.grades);
    const ctx = this.context(attrs, now);
    const result = rule.evaluate(ctx);
    const award = target.award && result.outcome === "PASS" ? new AwardSchedule(target.award, this.rules).awardFor(ctx) : null;

    const verdict: Verdict = result.outcome === "PASS" ? "ELIGIBLE" : result.outcome === "FAIL" ? "NOT_ELIGIBLE" : "NEEDS_INFO";
    const all = leaves(result);
    const failed = all.filter((l) => l.outcome === "FAIL");
    // A near miss is a single failed criterion with everything else met.
    const nearMiss = verdict === "NOT_ELIGIBLE" && failed.length === 1 && all.every((l) => l.outcome !== "UNKNOWN" || l === failed[0]) ? failed : null;

    const missingKeys = [...new Set([...result.missing, ...(award?.higherTierNeeds ?? [])])];
    return {
      targetId: target.id,
      title: target.title,
      verdict,
      criteria: result,
      perCriterion: all,
      nearMiss,
      expectedAward: award,
      missingQuestions: missingKeys.map((k) => this.question(k, rule)),
      errors,
      estimates,
      nextSteps: verdict === "ELIGIBLE" ? (target.howToApply ?? null) : null,
      source: target.source ?? null,
      lastVerifiedAt: target.lastVerifiedAt ?? null,
      disclaimer: target.disclaimer ?? DEFAULT_DISCLAIMER,
    };
  }
}
