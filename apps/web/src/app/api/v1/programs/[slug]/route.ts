import { getServices, json } from "@/lib/server";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { catalog } = await getServices();
  const program = await catalog.getProgram(slug);
  if (!program) return json({ error: "Not found" }, 404);
  const [institution, funding] = await Promise.all([
    catalog.getInstitution(program.institutionId),
    catalog.fundingFor(program.institutionId, program.id),
  ]);
  return json({ program, institution, funding });
}
