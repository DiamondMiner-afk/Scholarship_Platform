import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Checker } from "@/components/Checker";
import { CriteriaList } from "@/components/CriteriaTree";
import { OpportunityCard } from "@/components/OpportunityCard";
import { ReportIssue } from "@/components/ReportIssue";
import { Breadcrumbs, Fact, SourceLine } from "@/components/ui";
import { countryName, fieldName, levelName, money } from "@/lib/format";
import { getServices } from "@/lib/server";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const p = await (await getServices()).catalog.getProgram(slug);
  return p ? { title: p.name } : {};
}

export default async function ProgramPage({ params }: { params: Params }) {
  const { slug } = await params;
  const { catalog, checker } = await getServices();
  const p = await catalog.getProgram(slug);
  if (!p) notFound();
  const [inst, funding, target] = await Promise.all([catalog.getInstitution(p.institutionId), catalog.fundingFor(p.institutionId, p.id), catalog.checkable(p.id)]);
  const criteria = p.admissionRule ? checker.build(p.admissionRule).evaluate(checker.context({})) : null;

  return (
    <div className="container-page py-8">
      <Breadcrumbs items={[{ href: "/programs", label: "Programs" }, ...(inst ? [{ href: `/universities/${inst.slug}`, label: inst.name }] : []), { label: p.name }]} />
      <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
        <div className="space-y-6">
          <header>
            <h1 className="h1">{p.name}</h1>
            {inst && <p className="mt-1 text-slate-600"><Link href={`/universities/${inst.slug}`} className="hover:underline">{inst.name}</Link> · {inst.city}, {countryName(inst.country)}</p>}
          </header>

          <dl className="card grid gap-4 p-5 sm:grid-cols-3">
            <Fact label="Level">{levelName(p.level)}</Fact>
            <Fact label="Field">{fieldName(p.field)}</Fact>
            <Fact label="Duration">{p.durationMonths} months</Fact>
            <Fact label="Exams accepted">{p.examsAccepted.join(", ").replace(/_/g, " ") || "None required"}</Fact>
            {p.intake && <Fact label="Intake">{p.intake}</Fact>}
            <Fact label="Language">{p.languages.map((l) => (l === "en" ? "English" : l)).join(", ")}</Fact>
          </dl>

          <section className="card p-5">
            <h2 className="h2">Cost of attendance</h2>
            <table className="mt-3 w-full text-sm">
              <thead><tr className="border-b border-slate-200 text-left text-slate-500"><th className="py-2 font-medium">For</th><th className="py-2 font-medium">Tuition / year</th><th className="py-2 font-medium">Living / year</th><th className="py-2 font-medium">Year</th></tr></thead>
              <tbody>
                {p.costs.map((c, i) => (
                  <tr key={i} className="border-b border-slate-100 last:border-0">
                    <td className="py-2">{c.audience === "DOMESTIC" ? "Domestic students" : "International students"}</td>
                    <td className="py-2 font-medium">{money(c.tuition)}</td>
                    <td className="py-2">{money(c.living)}</td>
                    <td className="py-2">{c.academicYear}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {criteria && (
            <section className="card p-5">
              <h2 className="h2">Admission requirements</h2>
              <div className="mt-2"><CriteriaList node={criteria} showStatus={false} /></div>
            </section>
          )}

          {p.cutoffs.length > 0 && (
            <section className="card p-5">
              <h2 className="h2">Past cut-offs</h2>
              <p className="muted mt-1">Closing ranks and scores change every year. Use these as a guide only.</p>
              <table className="mt-3 w-full text-sm">
                <thead><tr className="border-b border-slate-200 text-left text-slate-500"><th className="py-2 font-medium">Exam</th><th className="py-2 font-medium">Year</th><th className="py-2 font-medium">Round</th><th className="py-2 font-medium">Category</th><th className="py-2 font-medium">Closing</th></tr></thead>
                <tbody>
                  {p.cutoffs.map((c, i) => (
                    <tr key={i} className="border-b border-slate-100 last:border-0">
                      <td className="py-2">{c.exam.replace(/_/g, " ")}</td><td className="py-2">{c.year}</td><td className="py-2">{c.round}</td><td className="py-2">{c.category ?? "—"}</td>
                      <td className="py-2 font-medium">{c.closingRank ? `Rank ${c.closingRank.toLocaleString("en-IN")}` : c.minScore ? `Score ${c.minScore}` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {funding.length > 0 && (
            <section>
              <h2 className="text-xl font-bold text-slate-900">Funding for this program</h2>
              <div className="mt-3 grid gap-4 md:grid-cols-2">{funding.map((o) => <OpportunityCard key={o.id} o={o} />)}</div>
            </section>
          )}

          <div className="space-y-3">
            <SourceLine source={p.source} lastVerifiedAt={p.lastVerifiedAt} />
            <ReportIssue targetId={p.id} />
          </div>
        </div>
        {target && (
          <aside className="lg:sticky lg:top-20 lg:self-start">
            <Checker targetId={p.id} slug={p.slug} kind="PROGRAM" title={`${p.name}${inst ? `, ${inst.name}` : ""}`} questions={checker.questions(target)} />
          </aside>
        )}
      </div>
    </div>
  );
}
