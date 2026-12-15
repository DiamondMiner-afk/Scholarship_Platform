/**
 * Rule engine (design doc §6.4, §7.3). Leaf rules test one attribute; the
 * combiners allOf / anyOf / atLeastNOf form a Composite of any depth.
 * New rule kinds are classes registered in RuleRegistry (Open/Closed).
 */
import { formatMoney, isMoney } from "@sw/domain";
import type {
  AllOfRuleJson,
  AnyOfRuleJson,
  AtLeastNOfRuleJson,
  AttrValue,
  EqualsRuleJson,
  EvalContext,
  EvalResult,
  ExamRankRuleJson,
  InSetRuleJson,
  LeafResult,
  MoneyMaxRuleJson,
  Outcome,
  RangeRuleJson,
  Rule,
  RuleJson,
} from "./types";

function fmtNum(n: number): string {
  return Number.isInteger(n) ? n.toLocaleString("en-IN") : String(Math.round(n * 100) / 100);
}

function show(v: AttrValue | undefined, ctx: EvalContext, attr: string): string | null {
  if (v === undefined || v === null || v === "") return null;
  if (isMoney(v)) return formatMoney(v);
  if (Array.isArray(v)) return v.length ? v.map((x) => ctx.describer.valueLabel(attr, x)).join(", ") : null;
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return fmtNum(v);
  return ctx.describer.valueLabel(attr, v);
}

function isMissing(v: AttrValue | undefined): boolean {
  return v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);
}

abstract class LeafRule<J extends RuleJson & { attr?: string }> implements Rule {
  constructor(protected readonly json: J) {}
  abstract readonly type: string;
  abstract get attr(): string;
  protected abstract test(v: AttrValue, ctx: EvalContext): { outcome: Outcome; gap?: string };
  protected abstract requiredText(ctx: EvalContext): string;

  evaluate(ctx: EvalContext): EvalResult {
    const v = ctx.attrs[this.attr];
    const required = this.requiredText(ctx);
    const text = this.json.label ?? `${ctx.describer.attrLabel(this.attr)}: ${required}`;
    const base: Omit<LeafResult, "outcome"> = {
      kind: "leaf",
      ruleType: this.type,
      attr: this.attr,
      text,
      studentValue: show(v, ctx, this.attr),
      required,
    };
    if (isMissing(v)) return { ...base, outcome: "UNKNOWN", missing: [this.attr] };
    const { outcome, gap } = this.test(v, ctx);
    return { ...base, outcome, gap, missing: [] };
  }

  attributes() {
    return [this.attr];
  }
  requiredExams(): string[] {
    const m = /^exam\.([A-Z0-9_]+)\./.exec(this.attr);
    return m ? [m[1]] : [];
  }
  valuesFor(_attr: string): string[] {
    return [];
  }
  toJSON(): RuleJson {
    return this.json;
  }
}

export class RangeRule extends LeafRule<RangeRuleJson> {
  readonly type = "range";
  get attr() {
    return this.json.attr;
  }
  protected requiredText() {
    const { min, max } = this.json;
    if (min !== undefined && max !== undefined) return `between ${fmtNum(min)} and ${fmtNum(max)}`;
    if (min !== undefined) return `at least ${fmtNum(min)}`;
    if (max !== undefined) return `at most ${fmtNum(max)}`;
    return "any value";
  }
  protected test(v: AttrValue) {
    const n = typeof v === "number" ? v : Number(v);
    if (!Number.isFinite(n)) return { outcome: "FAIL" as const };
    const { min, max } = this.json;
    if (min !== undefined && n < min) return { outcome: "FAIL" as const, gap: `${fmtNum(min - n)} short` };
    if (max !== undefined && n > max) return { outcome: "FAIL" as const, gap: `${fmtNum(n - max)} over` };
    return { outcome: "PASS" as const };
  }
}

export class InSetRule extends LeafRule<InSetRuleJson> {
  readonly type = "inSet";
  get attr() {
    return this.json.attr;
  }
  protected requiredText(ctx: EvalContext) {
    const vals = this.json.values.map((x) => ctx.describer.valueLabel(this.attr, x));
    return vals.length === 1 ? vals[0] : `one of ${vals.join(", ")}`;
  }
  protected test(v: AttrValue) {
    if (this.json.values.includes("*")) return { outcome: "PASS" as const };
    const have = Array.isArray(v) ? v : [String(v)];
    return { outcome: have.some((x) => this.json.values.includes(x)) ? ("PASS" as const) : ("FAIL" as const) };
  }
  valuesFor(attr: string) {
    return attr === this.attr ? this.json.values : [];
  }
}

export class EqualsRule extends LeafRule<EqualsRuleJson> {
  readonly type = "equals";
  get attr() {
    return this.json.attr;
  }
  protected requiredText(ctx: EvalContext) {
    const val = this.json.value;
    if (typeof val === "boolean") return val ? "Yes" : "No";
    return ctx.describer.valueLabel(this.attr, String(val));
  }
  protected test(v: AttrValue) {
    return { outcome: String(v) === String(this.json.value) ? ("PASS" as const) : ("FAIL" as const) };
  }
  valuesFor(attr: string) {
    return attr === this.attr && typeof this.json.value === "string" ? [this.json.value] : [];
  }
}

export class ExamRankRule extends LeafRule<ExamRankRuleJson> {
  readonly type = "examRank";
  get attr() {
    return `exam.${this.json.exam}.${this.json.rankType === "CATEGORY" ? "categoryRank" : "rank"}`;
  }
  protected requiredText() {
    return `rank ${fmtNum(this.json.maxRank)} or better`;
  }
  protected test(v: AttrValue) {
    const n = Number(v);
    if (!Number.isFinite(n)) return { outcome: "FAIL" as const };
    return n <= this.json.maxRank
      ? { outcome: "PASS" as const }
      : { outcome: "FAIL" as const, gap: `${fmtNum(n - this.json.maxRank)} ranks behind` };
  }
}

export class MoneyMaxRule extends LeafRule<MoneyMaxRuleJson> {
  readonly type = "moneyMax";
  get attr() {
    return this.json.attr;
  }
  protected requiredText() {
    return `at most ${formatMoney(this.json.max)}`;
  }
  protected test(v: AttrValue, ctx: EvalContext) {
    if (!isMoney(v)) return { outcome: "FAIL" as const };
    // Compared in the rule's currency (design doc §6.3).
    const inRule = v.currency === this.json.max.currency ? v : ctx.fx.convert(v, this.json.max.currency);
    return inRule.amount <= this.json.max.amount
      ? { outcome: "PASS" as const }
      : { outcome: "FAIL" as const, gap: `${formatMoney({ ...this.json.max, amount: inRule.amount - this.json.max.amount })} over` };
  }
}

// ---------------------------------------------------------------- Composite

abstract class GroupRule<J extends AllOfRuleJson | AnyOfRuleJson | AtLeastNOfRuleJson> implements Rule {
  constructor(
    protected readonly json: J,
    protected readonly children: Rule[],
  ) {}
  abstract readonly type: string;
  protected abstract combine(outcomes: Outcome[]): Outcome;
  protected abstract mode: "ALL" | "ANY" | "AT_LEAST";
  protected abstract defaultText(): string;

  evaluate(ctx: EvalContext): EvalResult {
    const results = this.children.map((c) => c.evaluate(ctx));
    const outcome = this.combine(results.map((r) => r.outcome));
    return {
      kind: "group",
      mode: this.mode,
      n: (this.json as AtLeastNOfRuleJson).n,
      text: this.json.label ?? this.defaultText(),
      outcome,
      children: results,
      // Only ask what could still change the verdict.
      missing:
        outcome === "UNKNOWN"
          ? [...new Set(results.filter((r) => r.outcome === "UNKNOWN").flatMap((r) => r.missing))]
          : [],
    };
  }
  attributes() {
    return [...new Set(this.children.flatMap((c) => c.attributes()))];
  }
  valuesFor(attr: string) {
    return [...new Set(this.children.flatMap((c) => c.valuesFor(attr)))];
  }
  abstract requiredExams(): string[];
  toJSON(): RuleJson {
    return { ...this.json, children: this.children.map((c) => c.toJSON()) } as RuleJson;
  }
}

export class AllOfRule extends GroupRule<AllOfRuleJson> {
  readonly type = "allOf";
  protected mode = "ALL" as const;
  protected defaultText() {
    return "All of the following";
  }
  protected combine(o: Outcome[]): Outcome {
    if (o.includes("FAIL")) return "FAIL";
    if (o.includes("UNKNOWN")) return "UNKNOWN";
    return "PASS";
  }
  requiredExams() {
    return [...new Set(this.children.flatMap((c) => c.requiredExams()))];
  }
}

export class AnyOfRule extends GroupRule<AnyOfRuleJson> {
  readonly type = "anyOf";
  protected mode = "ANY" as const;
  protected defaultText() {
    return "Any one of the following";
  }
  protected combine(o: Outcome[]): Outcome {
    if (o.includes("PASS")) return "PASS";
    if (o.includes("UNKNOWN")) return "UNKNOWN";
    return "FAIL";
  }
  /** An exam is required only if every alternative requires it. */
  requiredExams() {
    const sets = this.children.map((c) => new Set(c.requiredExams()));
    if (sets.length === 0) return [];
    return [...sets[0]].filter((e) => sets.every((s) => s.has(e)));
  }
}

export class AtLeastNOfRule extends GroupRule<AtLeastNOfRuleJson> {
  readonly type = "atLeastNOf";
  protected mode = "AT_LEAST" as const;
  protected defaultText() {
    return `At least ${this.json.n} of the following`;
  }
  protected combine(o: Outcome[]): Outcome {
    const pass = o.filter((x) => x === "PASS").length;
    const unknown = o.filter((x) => x === "UNKNOWN").length;
    if (pass >= this.json.n) return "PASS";
    if (pass + unknown < this.json.n) return "FAIL";
    return "UNKNOWN";
  }
  requiredExams() {
    return [];
  }
}

// ---------------------------------------------------------------- Registry / Factory

type RuleFactory = (json: RuleJson, build: (j: RuleJson) => Rule) => Rule;

export class RuleRegistry {
  private readonly factories = new Map<string, RuleFactory>();

  register(type: string, factory: RuleFactory): this {
    this.factories.set(type, factory);
    return this;
  }

  types(): string[] {
    return [...this.factories.keys()];
  }

  /** Builds a rule tree from stored JSON. Throws RuleValidationError on bad input. */
  build = (json: RuleJson): Rule => {
    if (!json || typeof json !== "object" || typeof (json as RuleJson).type !== "string") {
      throw new RuleValidationError("Each rule needs a type");
    }
    const f = this.factories.get(json.type);
    if (!f) throw new RuleValidationError(`Unknown rule type: ${json.type}`);
    return f(json, this.build);
  };
}

export class RuleValidationError extends Error {}

function need(cond: unknown, msg: string): void {
  if (!cond) throw new RuleValidationError(msg);
}

export function defaultRuleRegistry(): RuleRegistry {
  return new RuleRegistry()
    .register("range", (j) => {
      const r = j as RangeRuleJson;
      need(typeof r.attr === "string", "range needs attr");
      need(r.min !== undefined || r.max !== undefined, "range needs min or max");
      return new RangeRule(r);
    })
    .register("inSet", (j) => {
      const r = j as InSetRuleJson;
      need(typeof r.attr === "string" && Array.isArray(r.values) && r.values.length > 0, "inSet needs attr and values");
      return new InSetRule(r);
    })
    .register("equals", (j) => {
      const r = j as EqualsRuleJson;
      need(typeof r.attr === "string" && r.value !== undefined, "equals needs attr and value");
      return new EqualsRule(r);
    })
    .register("examRank", (j) => {
      const r = j as ExamRankRuleJson;
      need(typeof r.exam === "string" && typeof r.maxRank === "number", "examRank needs exam and maxRank");
      return new ExamRankRule(r);
    })
    .register("moneyMax", (j) => {
      const r = j as MoneyMaxRuleJson;
      need(typeof r.attr === "string" && isMoney(r.max), "moneyMax needs attr and max {amount, currency}");
      return new MoneyMaxRule(r);
    })
    .register("allOf", (j, build) => {
      const r = j as AllOfRuleJson;
      need(Array.isArray(r.children) && r.children.length > 0, "allOf needs children");
      return new AllOfRule(r, r.children.map(build));
    })
    .register("anyOf", (j, build) => {
      const r = j as AnyOfRuleJson;
      need(Array.isArray(r.children) && r.children.length > 0, "anyOf needs children");
      return new AnyOfRule(r, r.children.map(build));
    })
    .register("atLeastNOf", (j, build) => {
      const r = j as AtLeastNOfRuleJson;
      need(Array.isArray(r.children) && Number.isInteger(r.n) && r.n >= 1 && r.n <= r.children.length, "atLeastNOf needs 1 ≤ n ≤ children");
      return new AtLeastNOfRule(r, r.children.map(build));
    });
}
