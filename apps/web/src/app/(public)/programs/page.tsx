import type { Metadata } from "next";
import Link from "next/link";
import { COUNTRIES, FIELDS, LEVEL_OPTIONS } from "@sw/eligibility";
import { EXAMS } from "@sw/scores";
import { FilterBar } from "@/components/FilterBar";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { countryName, fieldName, levelName, money } from "@/lib/format";
import { readParams, type SearchParams } from "@/lib/params";
import { getServices } from "@/lib/server";

export const metadata: Metadata = { title: "Programs" };

export default async function ProgramsPage({ searchParams }: { searchParams: SearchParams }) {
  const v = await readParams(searchParams, ["q", "country", "level", "field", "exam"]);
  const { catalog } = await getServices();
  const programs = await catalog.searchPrograms(v);
  const insts = new Map((await catalog.searchInstitutions()).map((i) => [i.id, i]));

  return (
    <>
      <PageHeader title="Programs" intro="Search programs by country, level, field and the entrance or language exam they accept. Each program has an admission estimate checker.">
        <FilterBar
          action="/programs"
          values={v}
          placeholder="Search programs or universities…"
          filters={[
            { name: "country", label: "Country", options: COUNTRIES },
            { name: "level", label: "Level", options: LEVEL_OPTIONS },
            { name: "field", label: "Field", options: FIELDS },
            { name: "exam", label: "Exam", options: EXAMS.map((e) => ({ value: e.id, label: e.name })) },
          ]}
        />
      </PageHeader>
      <div className="container-page py-8">
        <p className="muted mb-4">{programs.length} program{programs.length === 1 ? "" : "s"}</p>
        {programs.length === 0 ? <EmptyState title="No programs match these filters" /> : (
          <div className="grid gap-4 md:grid-cols-2">
            {programs.map((p) => {
              const inst = insts.get(p.institutionId);
              return (
                <Link key={p.id} href={`/programs/${p.slug}`} className="card block p-5 transition hover:border-brand-200 hover:shadow">
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={inst?.country === "IN" ? "violet" : "blue"}>{countryName(inst?.country ?? "")}</Badge>
                    <Badge>{levelName(p.level)}</Badge>
                    <Badge>{fieldName(p.field)}</Badge>
                  </div>
                  <h2 className="mt-3 font-semibold text-slate-900">{p.name}</h2>
                  <p className="text-sm text-slate-500">{inst?.name}</p>
                  <p className="mt-2 text-sm text-slate-700">
                    {Math.round(p.durationMonths / 12 * 10) / 10} years · {money(p.costs[0]?.tuition)} tuition/yr
                    {p.examsAccepted.length > 0 && ` · ${p.examsAccepted.join(", ").replace(/_/g, " ")}`}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
