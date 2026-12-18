import { parseResumeText } from "@sw/resume";
import { clientKey, json, rateLimit } from "@/lib/server";

export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * POST /api/v1/resume/parse (multipart, field "file") — extracts marks and
 * exam scores to pre-fill the profile. The file is read in memory and never stored.
 */
export async function POST(req: Request) {
  if (!rateLimit(`resume:${clientKey(req)}`, 20)) return json({ error: "Too many uploads. Please wait a minute." }, 429);
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return json({ error: "Upload a file in the 'file' field." }, 400);
  if (file.size > MAX_BYTES) return json({ error: "File is larger than 5 MB." }, 413);

  const name = file.name.toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text: string;
  try {
    if (file.type === "application/pdf" || name.endsWith(".pdf")) {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes);
      const out = await extractText(pdf, { mergePages: true });
      text = Array.isArray(out.text) ? out.text.join("\n") : out.text;
    } else if (file.type.startsWith("text/") || name.endsWith(".txt") || name.endsWith(".md")) {
      text = new TextDecoder().decode(bytes);
    } else {
      return json({ error: "Upload a PDF or a plain-text resume." }, 415);
    }
  } catch {
    return json({ error: "We couldn't read that file. Try another PDF, or fill in the form instead." }, 422);
  }
  if (!text.trim()) return json({ error: "No text found. Scanned PDFs aren't supported yet; please fill in the form." }, 422);
  return json(parseResumeText(text));
}
