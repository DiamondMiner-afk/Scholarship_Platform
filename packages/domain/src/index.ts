/**
 * Shared value objects (design doc §7.7 "Value Object").
 * They make currency, score and time-zone mistakes hard to write.
 */

/** ISO 3166-1 alpha-2 country code, e.g. "IN", "US". */
export type CountryCode = string;
/** ISO 4217 currency code, e.g. "INR", "USD". */
export type CurrencyCode = string;
/** Exam id from the exams table, e.g. "JEE_MAIN", "IELTS". */
export type ExamId = string;

export type Level = "SCHOOL" | "DIPLOMA" | "BACHELOR" | "MASTER" | "PHD";
export const LEVELS: Level[] = ["SCHOOL", "DIPLOMA", "BACHELOR", "MASTER", "PHD"];

// ---------------------------------------------------------------- Money

export interface Money {
  amount: number;
  currency: CurrencyCode;
}

export function money(amount: number, currency: CurrencyCode): Money {
  if (!Number.isFinite(amount)) throw new Error(`Invalid money amount: ${amount}`);
  return { amount, currency: currency.toUpperCase() };
}

export function isMoney(v: unknown): v is Money {
  return (
    typeof v === "object" &&
    v !== null &&
    typeof (v as Money).amount === "number" &&
    typeof (v as Money).currency === "string"
  );
}

export function formatMoney(m: Money, locale = "en-IN"): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: m.currency,
      maximumFractionDigits: 0,
    }).format(m.amount);
  } catch {
    return `${m.currency} ${m.amount.toLocaleString(locale)}`;
  }
}

export interface ExchangeRateProvider {
  convert(m: Money, to: CurrencyCode): Money;
}

/**
 * Fixed, approximate rates for development only. Production should implement
 * ExchangeRateProvider against a rates feed stored in the exchange_rates table.
 */
export class StaticExchangeRates implements ExchangeRateProvider {
  /** Units of currency per 1 USD. */
  constructor(
    private readonly perUsd: Record<CurrencyCode, number> = {
      USD: 1,
      INR: 85,
      GBP: 0.79,
      EUR: 0.92,
      CAD: 1.37,
      AUD: 1.52,
    },
  ) {}

  convert(m: Money, to: CurrencyCode): Money {
    const from = this.perUsd[m.currency];
    const target = this.perUsd[to.toUpperCase()];
    if (from === undefined || target === undefined) {
      throw new Error(`No exchange rate for ${m.currency} -> ${to}`);
    }
    return money((m.amount / from) * target, to);
  }
}

// ---------------------------------------------------------------- Score100

/** A result converted to a 0–100 scale. `estimate` is true when the conversion is not an official formula. */
export class Score100 {
  private constructor(
    readonly value: number,
    readonly estimate: boolean,
  ) {}

  static of(value: number): Score100 {
    if (!Number.isFinite(value)) throw new Error(`Invalid score: ${value}`);
    const clamped = Math.min(100, Math.max(0, value));
    return new Score100(Math.round(clamped * 100) / 100, false);
  }

  asEstimate(): Score100 {
    return new Score100(this.value, true);
  }
}

// ---------------------------------------------------------------- Deadlines

export interface ZonedDeadline {
  /** ISO date-time in UTC. */
  at: string;
  /** IANA time zone the provider states the deadline in. */
  zone: string;
}

export function daysUntil(deadline: ZonedDeadline | null | undefined, now = new Date()): number | null {
  if (!deadline) return null;
  return Math.ceil((new Date(deadline.at).getTime() - now.getTime()) / 86_400_000);
}

// ---------------------------------------------------------------- Sources

/** Every fact keeps where it came from (design principle "Every fact has a source"). */
export interface SourceRef {
  name: string;
  url: string;
  license: string;
  fetchedAt: string;
}
