import { AwardSchedule, RuleValidationError, type AwardScheduleJson, type Checkable, type RuleJson } from "@sw/eligibility";
import { getServices, json } from "@/lib/server";
import { sanitizeAnswers } from "@/lib/sanitize";

interface TestProfile {
  name: string;
  answers: Record<string, unknown>;
  expect?: "ELIGIBLE" | "NOT_ELIGIBLE" | "NEEDS_INFO";
}

/**
 * POST /api/v1/admin/rules/dry-run — test a rule against test profiles that
 * must pass and must fail (design doc §4 "Correctness"). Read-only.
 * TODO: restrict to editors once Supabase Auth roles are wired.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { rule?: RuleJson; award?: AwardScheduleJson; profiles?: TestProfile[] } | null;
  if (!body?.rule) return json({ error: "Send JSON: { rule, award?, profiles: [{ name, answers, expect? }] }" }, 400);
  const { checker } = await getServices();
  try {
    const rule = checker.build(body.rule);
    if (body.award) new AwardSchedule(body.award, checker.rules);
    const target: Checkable = { id: "dry-run", kind: "SCHOLARSHIP", title: "Dry run", eligibility: body.rule, award: body.award };
    const results = (Array.isArray(body.profiles) ? body.profiles : []).slice(0, 50).map((p) => {
      const report = checker.check(target, sanitizeAnswers(p.answers));
      return {
        name: String(p.name ?? "Unnamed"),
        expected: p.expect ?? null,
        verdict: report.verdict,
        ok: p.expect ? p.expect === report.verdict : null,
        award: report.expectedAward?.text ?? null,
        failed: report.perCriterion.filter((l) => l.outcome === "FAIL").map((l) => l.text),
        missing: report.missingQuestions.map((q) => q.key),
        errors: report.errors,
      };
    });
    return json({
      valid: true,
      attributes: rule.attributes(),
      requiredExams: rule.requiredExams(),
      questions: checker.questions(target).map((q) => ({ key: q.key, question: q.question })),
      results,
      allPassed: results.every((r) => r.ok !== false),
    });
  } catch (e) {
    if (e instanceof RuleValidationError) return json({ valid: false, error: e.message }, 422);
    throw e;
  }
}
