/**
 * Personal matching (design doc §2.5, §6.6): the repository narrows the
 * catalog, the engine evaluates the remaining rules, then a RankingStrategy
 * orders the list.
 */
import { daysUntil, formatMoney, type ExchangeRateProvider } from "@sw/domain";
import { opportunityRegion, type CatalogRepository, type Opportunity, type Region } from "@sw/catalog";
import {
  AttributeDictionary,
  AwardSchedule,
  benefitYearlyValue,
  EligibilityChecker,
  leaves,
  profileToAttributes,
  type AwardResult,
  type LeafResult,
  type StudentProfile,
} from "@sw/eligibility";

export type MatchLabel = "ELIGIBLE" | "NEEDS_INFO" | "NEAR_MISS";

export interface Match {
  opportunity: Opportunity;
  region: Region;
  label: MatchLabel;
  award: AwardResult | null;
  /** Yearly value in the student's currency, for display and ranking. */
  valueInCurrency: number | null;
  valueText: string | null;
  daysLeft: number | null;
  /** For NEEDS_INFO: the questions still to answer. For NEAR_MISS: the failed criterion. */
  missing: string[];
  failed: LeafResult[];
  score: number;
}

export interface RankingStrategy {
  score(m: Omit<Match, "score">, now: Date): number;
}

/**
 * Default ranking: deadline urgency, award value, how specifically the item
 * targets the student, and data freshness (design doc §2.5).
 */
export class DefaultRanking implements RankingStrategy {
  score(m: Omit<Match, "score">, now: Date): number {
    const labelWeight = m.label === "ELIGIBLE" ? 100 : m.label === "NEEDS_INFO" ? 60 : 30;
    const urgency = m.daysLeft === null ? 5 : m.daysLeft < 0 ? -100 : Math.max(0, 20 - m.daysLeft / 9);
    const value = m.valueInCurrency ? Math.min(25, Math.log10(1 + m.valueInCurrency) * 4) : 0;
    const o = m.opportunity;
    const specificity =
      (o.homeStates.includes("*") ? 0 : 4) +
      (o.fields.includes("*") ? 0 : 3) +
      (o.levels.includes("*") ? 0 : 1) +
      (o.countries.includes("*") ? 0 : 1) +
      (o.links.length ? 3 : 0);
    const ageDays = (now.getTime() - new Date(o.lastVerifiedAt).getTime()) / 86_400_000;
    const freshness = Math.max(0, 5 - ageDays / 30);
    return Math.round((labelWeight + urgency + value + specificity + freshness) * 10) / 10;
  }
}

export interface MatchOptions {
  kind?: "SCHOLARSHIP" | "LOAN";
  region?: Region;
  countries?: string[];
  includeNearMiss?: boolean;
  now?: Date;
}

function valueSuffix(o: Opportunity, award: AwardResult | null): string {
  if (o.kind === "LOAN") return " max";
  const b = award?.benefit ?? o.award?.tiers[0]?.benefit;
  if (b?.type === "CASH" && (b.period ?? "ONE_TIME") === "ONE_TIME") return " one-time";
  return "/yr";
}

export class MatchService {
  constructor(
    private readonly catalog: CatalogRepository,
    private readonly checker: EligibilityChecker,
    private readonly fx: ExchangeRateProvider,
    private readonly ranking: RankingStrategy = new DefaultRanking(),
  ) {}

  async match(profile: StudentProfile, opts: MatchOptions = {}): Promise<Match[]> {
    const now = opts.now ?? new Date();
    const dict: AttributeDictionary = this.checker.dictionary;
    const { attrs } = profileToAttributes(profile, dict, this.checker.grades);
    const currency = profile.currency ?? "INR";

    const candidates = await this.catalog.candidates({
      targetCountries: profile.targetCountries,
      homeState: profile.homeState,
      targetLevels: profile.targetLevel ? [profile.targetLevel] : [],
      fields: profile.fields,
      examsTaken: profile.examResults.map((e) => e.exam),
      now,
    });

    const ctx = this.checker.context(attrs, now);
    const out: Match[] = [];
    for (const o of candidates) {
      if (opts.kind && o.kind !== opts.kind) continue;
      const region = opportunityRegion(o);
      if (opts.region && opts.region !== "ALL" && region !== "ALL" && region !== opts.region) continue;
      if (opts.countries?.length && !o.countries.includes("*") && !o.countries.some((c) => opts.countries!.includes(c))) continue;

      const result = this.checker.build(o.eligibility).evaluate(ctx);
      const all = leaves(result);
      const failed = all.filter((l) => l.outcome === "FAIL");
      let label: MatchLabel;
      if (result.outcome === "PASS") label = "ELIGIBLE";
      else if (result.outcome === "UNKNOWN") label = "NEEDS_INFO";
      else if (failed.length === 1 && opts.includeNearMiss !== false) label = "NEAR_MISS";
      else continue;

      const award = label === "ELIGIBLE" && o.award ? new AwardSchedule(o.award, this.checker.rules).awardFor(ctx) : null;
      const value = this.value(o, award, currency);
      const partial: Omit<Match, "score"> = {
        opportunity: o,
        region,
        label,
        award,
        valueInCurrency: value,
        valueText: value ? `${formatMoney({ amount: value, currency })}${valueSuffix(o, award)}` : null,
        daysLeft: daysUntil(o.closesAt, now),
        missing: result.missing,
        failed: label === "NEAR_MISS" ? failed : [],
      };
      out.push({ ...partial, score: this.ranking.score(partial, now) });
    }
    return out.sort((a, b) => b.score - a.score);
  }

  private value(o: Opportunity, award: AwardResult | null, currency: string): number | null {
    try {
      if (o.kind === "LOAN" && o.loan) return Math.round(this.fx.convert(o.loan.maxAmount, currency).amount);
      if (award) {
        const v = benefitYearlyValue(award.benefit, currency, this.fx, o.indicativeValue);
        if (v > 0 && Number.isFinite(v)) return Math.round(v);
      }
      if (o.indicativeValue) return Math.round(this.fx.convert(o.indicativeValue, currency).amount);
      // Without an award decided, value the best band for ranking.
      const top = o.award?.tiers[0]?.benefit;
      if (top) {
        const v = benefitYearlyValue(top, currency, this.fx);
        if (v > 0 && Number.isFinite(v)) return Math.round(v);
      }
    } catch {
      /* unknown currency: leave unvalued */
    }
    return null;
  }
}
