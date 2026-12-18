import { getServices, json } from "@/lib/server";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { catalog } = await getServices();
  const institution = await catalog.getInstitution(slug);
  if (!institution) return json({ error: "Not found" }, 404);
  const [programs, funding] = await Promise.all([
    catalog.searchPrograms({ institutionId: institution.id }),
    catalog.fundingFor(institution.id),
  ]);
  return json({ institution, programs, funding });
}
