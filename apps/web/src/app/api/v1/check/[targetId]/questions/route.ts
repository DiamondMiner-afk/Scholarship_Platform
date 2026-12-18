import { getServices, json } from "@/lib/server";

/** GET /api/v1/check/{targetId}/questions — only the questions this item needs. */
export async function GET(_req: Request, { params }: { params: Promise<{ targetId: string }> }) {
  const { targetId } = await params;
  const { catalog, checker } = await getServices();
  const target = await catalog.checkable(targetId);
  if (!target) return json({ error: "Not found" }, 404);
  return json({ targetId: target.id, title: target.title, questions: checker.questions(target) });
}
