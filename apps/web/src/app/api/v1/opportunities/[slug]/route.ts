import { getServices, json } from "@/lib/server";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { catalog } = await getServices();
  const opportunity = await catalog.getOpportunity(slug);
  if (!opportunity) return json({ error: "Not found" }, 404);
  return json({ opportunity });
}
