import type { Region } from "@sw/catalog";
import { clientKey, getServices, json, rateLimit } from "@/lib/server";
import { sanitizeProfile } from "@/lib/sanitize";

/**
 * POST /api/v1/matches — personal match list for the profile in the body.
 * Becomes GET /api/v1/me/matches (profile loaded from the database) once
 * Supabase Auth is connected.
 */
export async function POST(req: Request) {
  if (!rateLimit(`match:${clientKey(req)}`, 60)) return json({ error: "Too many requests. Please wait a minute." }, 429);
  const body = (await req.json().catch(() => null)) as { profile?: unknown; kind?: string; region?: string; countries?: unknown } | null;
  if (!body?.profile) return json({ error: "Send JSON: { profile: { ... } }" }, 400);
  const { matches } = await getServices();
  const result = await matches.match(sanitizeProfile(body.profile), {
    kind: body.kind === "SCHOLARSHIP" || body.kind === "LOAN" ? body.kind : undefined,
    region: ["INDIA", "ABROAD", "ALL"].includes(body.region ?? "") ? (body.region as Region) : undefined,
    countries: Array.isArray(body.countries) ? body.countries.filter((c): c is string => typeof c === "string") : undefined,
  });
  return json({
    items: result.map((m) => ({
      id: m.opportunity.id,
      slug: m.opportunity.slug,
      kind: m.opportunity.kind,
      title: m.opportunity.title,
      provider: m.opportunity.provider.name,
      summary: m.opportunity.summary,
      countries: m.opportunity.countries,
      closesAt: m.opportunity.closesAt ?? null,
      region: m.region,
      label: m.label,
      award: m.award,
      valueText: m.valueText,
      daysLeft: m.daysLeft,
      missing: m.missing,
      failed: m.failed,
      score: m.score,
    })),
  });
}
