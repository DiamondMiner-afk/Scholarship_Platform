/**
 * Composition root (Dependency Inversion, design doc §7.6): the only place
 * that picks concrete implementations. Swap sampleCatalog() for a Supabase
 * repository here when the database is connected.
 */
import { sampleCatalog, type CatalogRepository } from "@sw/catalog";
import { StaticExchangeRates, type ExchangeRateProvider } from "@sw/domain";
import { AttributeDictionary, EligibilityChecker } from "@sw/eligibility";
import { MatchService } from "@sw/recommendation";

export interface Services {
  catalog: CatalogRepository;
  checker: EligibilityChecker;
  matches: MatchService;
  fx: ExchangeRateProvider;
  labels: Record<string, string>;
}

let services: Promise<Services> | null = null;

async function build(): Promise<Services> {
  const catalog = sampleCatalog();
  const fx = new StaticExchangeRates();
  const dictionary = new AttributeDictionary(await catalog.customAttributes());
  const [institutions, programs] = await Promise.all([catalog.searchInstitutions(), catalog.searchPrograms()]);
  const labels = await catalog.labels([...institutions.map((i) => i.id), ...programs.map((p) => p.id)]);
  const checker = new EligibilityChecker({ dictionary, fx, labelValue: (_attr, v) => labels[v] });
  return { catalog, checker, fx, labels, matches: new MatchService(catalog, checker, fx) };
}

export function getServices(): Promise<Services> {
  services ??= build();
  return services;
}

// ---------------------------------------------------------------- Rate limiting

const hits = new Map<string, { count: number; reset: number }>();

/**
 * Simple fixed-window limiter for guest endpoints (design doc §9 Q7).
 * In-memory: per instance only. Move to Redis/Upstash when scaling out.
 */
export function rateLimit(key: string, limit = 60, windowMs = 60_000): boolean {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    return true;
  }
  h.count++;
  return h.count <= limit;
}

export function clientKey(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

export function json(data: unknown, init?: number | ResponseInit): Response {
  return Response.json(data, typeof init === "number" ? { status: init } : init);
}
