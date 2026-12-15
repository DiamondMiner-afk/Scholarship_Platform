import type { InstitutionType, Region } from "@sw/catalog";
import { getServices, json } from "@/lib/server";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const { catalog } = await getServices();
  const items = await catalog.searchInstitutions({
    q: p.get("q") ?? undefined,
    country: p.get("country") ?? undefined,
    state: p.get("state") ?? undefined,
    type: (p.get("type") as InstitutionType) ?? undefined,
    region: (p.get("region") as Region) ?? undefined,
  });
  return json({ items, total: items.length });
}
