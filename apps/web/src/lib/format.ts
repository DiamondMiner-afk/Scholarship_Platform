import { daysUntil, formatMoney, type Money, type ZonedDeadline } from "@sw/domain";
import { COUNTRIES, FIELDS, INDIAN_STATES, LEVEL_OPTIONS } from "@sw/eligibility";

const label = (opts: Array<{ value: string; label: string }>) => (v: string) => opts.find((o) => o.value === v)?.label ?? v;

export const countryName = label(COUNTRIES);
export const stateName = label(INDIAN_STATES);
export const fieldName = label(FIELDS);
export const levelName = label(LEVEL_OPTIONS);

export function listOrAny(values: string[], fmt: (v: string) => string, any = "Any"): string {
  return values.includes("*") || values.length === 0 ? any : values.map(fmt).join(", ");
}

export function formatDeadline(d?: ZonedDeadline | null): string {
  if (!d) return "Rolling / no fixed deadline";
  const date = new Date(d.at);
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: d.zone }).format(date) + ` (${d.zone.split("/").pop()?.replace("_", " ")} time)`;
}

export function deadlineBadge(d?: ZonedDeadline | null, now = new Date()): { text: string; tone: "urgent" | "soon" | "normal" | "closed" } {
  const days = daysUntil(d, now);
  if (days === null) return { text: "Rolling", tone: "normal" };
  if (days < 0) return { text: "Closed", tone: "closed" };
  if (days <= 14) return { text: `${days} day${days === 1 ? "" : "s"} left`, tone: "urgent" };
  if (days <= 45) return { text: `${days} days left`, tone: "soon" };
  return { text: `${days} days left`, tone: "normal" };
}

export const money = (m?: Money | null) => (m ? formatMoney(m) : "—");

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(iso));
}
