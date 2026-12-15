import { getServices, json } from "@/lib/server";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const { catalog } = await getServices();
  const items = await catalog.searchPrograms({
    q: p.get("q") ?? undefined,
    country: p.get("country") ?? undefined,
    level: p.get("level") ?? undefined,
    field: p.get("field") ?? undefined,
    exam: p.get("exam") ?? undefined,
  });
  return json({ items, total: items.length });
}
