import type { Region } from "@sw/catalog";
import { getServices, json } from "@/lib/server";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const kind = p.get("kind");
  const { catalog } = await getServices();
  const items = await catalog.searchOpportunities({
    q: p.get("q") ?? undefined,
    kind: kind === "SCHOLARSHIP" || kind === "LOAN" ? kind : undefined,
    country: p.get("country") ?? undefined,
    state: p.get("state") ?? undefined,
    level: p.get("level") ?? undefined,
    field: p.get("field") ?? undefined,
    basis: p.get("basis") ?? undefined,
    region: (p.get("region") as Region) ?? undefined,
  });
  return json({ items, total: items.length });
}
