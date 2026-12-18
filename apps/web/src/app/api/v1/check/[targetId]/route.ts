import { clientKey, getServices, json, rateLimit } from "@/lib/server";
import { sanitizeAnswers } from "@/lib/sanitize";

/**
 * POST /api/v1/check/{targetId} — run the eligibility check.
 * Works for guests: answers stay in this request and are never stored.
 */
export async function POST(req: Request, { params }: { params: Promise<{ targetId: string }> }) {
  if (!rateLimit(`check:${clientKey(req)}`, 120)) return json({ error: "Too many checks. Please wait a minute." }, 429);
  const { targetId } = await params;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ error: "Send JSON: { answers: { ... } }" }, 400);
  const { catalog, checker } = await getServices();
  const target = await catalog.checkable(targetId);
  if (!target) return json({ error: "Not found" }, 404);
  return json(checker.check(target, sanitizeAnswers((body as { answers?: unknown }).answers)));
}
