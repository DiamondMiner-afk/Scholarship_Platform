import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { INSTITUTION_TYPE_LABELS } from "@sw/catalog";
import { OpportunityCard } from "@/components/OpportunityCard";
import { ReportIssue } from "@/components/ReportIssue";
import { Badge, Breadcrumbs, Fact, SourceLine } from "@/components/ui";
import { countryName, fieldName, levelName, money, stateName } from "@/lib/format";
import { getServices } from "@/lib/server";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const i = await (await getServices()).catalog.getInstitution(slug);
  return i ? { title: i.name, description: i.summary } : {};
}

export default async function UniversityPage({ params }: { params: Params }) {
  const { slug } = await params;
  const { catalog } = await getServices();
  const inst = await catalog.getInstitution(slug);
  if (!inst) notFound();
  const [programs, funding] = await Promise.all([catalog.searchPrograms({ institutionId: inst.id }), catalog.fundingFor(inst.id)]);

  return (
    <div className="container-page py-8">
      <Breadcrumbs items={[{ href: "/universities", label: "Universities" }, { label: inst.name }]} />
      <div className="flex flex-wrap gap-2">
        <Badge tone={inst.country === "IN" ? "violet" : "blue"}>{countryName(inst.country)}</Badge>
        <Badge>{INSTITUTION_TYPE_LABELS[inst.type]}</Badge>
      </div>
      <h1 className="h1 mt-3">{inst.name}</h1>
      <p className="mt-1 text-slate-600">{inst.city}{inst.country === "IN" && inst.regionCode ? `, ${stateName(inst.regionCode)}` : ""}, {countryName(inst.country)}</p>
      <p className="mt-4 max-w-3xl text-slate-800">{inst.summary}</p>

      <dl className="card mt-6 grid gap-4 p-5 sm:grid-cols-3">
        <Fact label="Website"><a href={inst.website} target="_blank" rel="nofollow noopener" className="text-brand-700 hover:underline">{inst.website.replace(/^https?:\/\//, "")}</a></Fact>
        {inst.aidPageUrl && <Fact label="Financial aid"><a href={inst.aidPageUrl} target="_blank" rel="nofollow noopener" className="text-brand-700 hover:underline">Official aid page</a></Fact>}
        <Fact label="Programs listed">{programs.length}</Fact>
      </dl>

      <section className="mt-8">
        <h2 className="text-xl font-bold text-slate-900">Programs</h2>
        <div className="card mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="border-b border-slate-200 text-left text-slate-500"><th className="px-4 py-3 font-medium">Program</th><th className="px-4 py-3 font-medium">Level</th><th className="px-4 py-3 font-medium">Field</th><th className="px-4 py-3 font-medium">Exams</th><th className="px-4 py-3 font-medium">Tuition / year</th></tr></thead>
            <tbody>
              {programs.map((p) => (
                <tr key={p.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3"><Link href={`/programs/${p.slug}`} className="font-medium text-brand-700 hover:underline">{p.name}</Link></td>
                  <td className="px-4 py-3">{levelName(p.level)}</td>
                  <td className="px-4 py-3">{fieldName(p.field)}</td>
                  <td className="px-4 py-3">{p.examsAccepted.join(", ").replace(/_/g, " ") || "—"}</td>
                  <td className="px-4 py-3">{money(p.costs[0]?.tuition)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {funding.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-bold text-slate-900">Scholarships and loans here</h2>
          <div className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{funding.map((o) => <OpportunityCard key={o.id} o={o} />)}</div>
        </section>
      )}

      <div className="mt-8 space-y-3">
        <SourceLine source={inst.source} lastVerifiedAt={inst.lastVerifiedAt} />
        <ReportIssue targetId={inst.id} />
      </div>
    </div>
  );
}
