import { clientKey, json, rateLimit } from "@/lib/server";

interface Report {
  targetId: string;
  message: string;
  at: string;
}

/** In-memory until the error_reports table exists; editors see these in the review queue. */
const reports: Report[] = [];

/** POST /api/v1/reports — "Report incorrect information" on every page. */
export async function POST(req: Request) {
  if (!rateLimit(`report:${clientKey(req)}`, 10)) return json({ error: "Too many reports. Please wait a minute." }, 429);
  const body = (await req.json().catch(() => null)) as { targetId?: unknown; message?: unknown } | null;
  const targetId = typeof body?.targetId === "string" ? body.targetId.slice(0, 100) : "";
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 2000) : "";
  if (!targetId || message.length < 5) return json({ error: "Tell us what is wrong (at least 5 characters)." }, 400);
  reports.push({ targetId, message, at: new Date().toISOString() });
  return json({ ok: true }, 201);
}

