import type { Metadata } from "next";
import { RuleDryRun } from "@/components/RuleDryRun";
import { Badge, PageHeader } from "@/components/ui";
import { getServices } from "@/lib/server";

export const metadata: Metadata = { title: "Editor tools", robots: { index: false } };

export default async function AdminPage() {
  const { checker } = await getServices();
  const attrs = checker.dictionary.all();
  return (
    <>
      <PageHeader title="Editor tools" intro="Test eligibility rules before publishing, and browse the criteria dictionary. Read-only for now: the import pipeline, review queue and publishing arrive with Supabase.">
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Not yet behind login. Restrict this route to editors and reviewers (Supabase Auth roles) before deploying.
        </p>
      </PageHeader>
      <div className="container-page space-y-10 py-8">
        <section>
          <h2 className="text-xl font-bold text-slate-900">Rule dry run</h2>
          <p className="muted mb-4 mt-1">Rule types: {checker.rules.types().join(", ")}. Answers use attribute keys from the dictionary below.</p>
          <RuleDryRun />
        </section>
        <section>
          <h2 className="text-xl font-bold text-slate-900">Criteria dictionary</h2>
          <p className="muted mt-1">{attrs.length} attributes. Admin-defined criteria use the <code>custom.</code> prefix.</p>
          <div className="card mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead><tr className="border-b border-slate-200 text-left text-slate-500"><th className="px-4 py-2 font-medium">Key</th><th className="px-4 py-2 font-medium">Type</th><th className="px-4 py-2 font-medium">Question</th><th className="px-4 py-2 font-medium">Group</th></tr></thead>
              <tbody>
                {attrs.map((a) => (
                  <tr key={a.key} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-2 font-mono text-xs">{a.key} {!a.builtIn && <Badge tone="violet">custom</Badge>}</td>
                    <td className="px-4 py-2">{a.type}</td>
                    <td className="px-4 py-2 text-slate-700">{a.question}</td>
                    <td className="px-4 py-2 text-slate-500">{a.group}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
