import { getServices, json } from "@/lib/server";

/** GET /api/v1/attributes — the criteria dictionary (built-in and admin-defined). */
export async function GET() {
  const { checker } = await getServices();
  return json({ items: checker.dictionary.all() });
}
