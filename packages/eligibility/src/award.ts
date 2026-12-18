/**
 * Award bands (design doc §6.4). An AwardSchedule holds ordered tiers; the
 * first tier whose condition passes decides the award, which models
 * "score band → award" for any criterion.
 */
import { formatMoney, type ExchangeRateProvider, type Money } from "@sw/domain";
import type { RuleRegistry } from "./rules";
import type { EvalContext, Rule, RuleJson } from "./types";

export type Benefit =
  | { type: "TUITION_WAIVER"; percent: number; cap?: Money }
  | { type: "CASH"; amount: Money; period?: "ONE_TIME" | "YEARLY" | "MONTHLY" }
  | { type: "STIPEND"; amount: Money; period: "MONTHLY" | "YEARLY" };

export interface AwardScheduleJson {
  tiers: Array<{ when: RuleJson; benefit: Benefit }>;
}

export interface AwardResult {
  tierIndex: number;
  benefit: Benefit;
  text: string;
  /** True when a higher tier could not be decided because an answer is missing. */
  possiblyHigher: boolean;
  higherTierNeeds: string[];
}

export function describeBenefit(b: Benefit): string {
  switch (b.type) {
    case "TUITION_WAIVER":
      return `${b.percent}% tuition waiver${b.cap ? ` (up to ${formatMoney(b.cap)})` : ""}`;
    case "CASH": {
      const p = b.period === "YEARLY" ? " per year" : b.period === "MONTHLY" ? " per month" : "";
      return `${formatMoney(b.amount)}${p}`;
    }
    case "STIPEND":
      return `${formatMoney(b.amount)} stipend ${b.period === "MONTHLY" ? "per month" : "per year"}`;
  }
}

/**
 * Yearly money value of a benefit in `currency`, for ranking. Tuition waivers
 * need the program's tuition; without it they are valued from `tuitionHint`.
 */
export function benefitYearlyValue(b: Benefit, currency: string, fx: ExchangeRateProvider, tuitionHint?: Money): number {
  const conv = (m: Money) => (m.currency === currency ? m.amount : fx.convert(m, currency).amount);
  switch (b.type) {
    case "TUITION_WAIVER": {
      if (!tuitionHint && !b.cap) return 0;
      const full = tuitionHint ? conv(tuitionHint) * (b.percent / 100) : Infinity;
      return Math.min(full, b.cap ? conv(b.cap) : Infinity);
    }
    case "CASH":
      return conv(b.amount) * (b.period === "MONTHLY" ? 12 : 1);
    case "STIPEND":
      return conv(b.amount) * (b.period === "MONTHLY" ? 12 : 1);
  }
}

export class AwardSchedule {
  private readonly tiers: Array<{ when: Rule; benefit: Benefit }>;

  constructor(json: AwardScheduleJson, registry: RuleRegistry) {
    this.tiers = json.tiers.map((t) => ({ when: registry.build(t.when), benefit: t.benefit }));
  }

  attributes(): string[] {
    return [...new Set(this.tiers.flatMap((t) => t.when.attributes()))];
  }

  awardFor(ctx: EvalContext): AwardResult | null {
    const higherTierNeeds = new Set<string>();
    for (let i = 0; i < this.tiers.length; i++) {
      const r = this.tiers[i].when.evaluate(ctx);
      if (r.outcome === "UNKNOWN") r.missing.forEach((m) => higherTierNeeds.add(m));
      if (r.outcome === "PASS") {
        return {
          tierIndex: i,
          benefit: this.tiers[i].benefit,
          text: describeBenefit(this.tiers[i].benefit),
          possiblyHigher: higherTierNeeds.size > 0,
          higherTierNeeds: [...higherTierNeeds],
        };
      }
    }
    return null;
  }

  /** Every band, for display on the scholarship page. */
  describeTiers(ctx: Omit<EvalContext, "attrs">): Array<{ condition: string; benefit: string }> {
    return this.tiers.map((t) => {
      const r = t.when.evaluate({ ...ctx, attrs: {} });
      return { condition: r.text, benefit: describeBenefit(t.benefit) };
    });
  }
}
