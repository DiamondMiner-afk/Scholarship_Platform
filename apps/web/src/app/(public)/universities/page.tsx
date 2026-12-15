import type { Metadata } from "next";
import Link from "next/link";
import { INSTITUTION_TYPE_LABELS, type InstitutionType, type Region } from "@sw/catalog";
import { COUNTRIES, INDIAN_STATES } from "@sw/eligibility";
import { FilterBar } from "@/components/FilterBar";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { countryName, stateName } from "@/lib/format";
import { readParams, type SearchParams } from "@/lib/params";
import { getServices } from "@/lib/server";

export const metadata: Metadata = { title: "Universities in India and abroad" };

export default async function UniversitiesPage({ searchParams }: { searchParams: SearchParams }) {
  const v = await readParams(searchParams, ["q", "region", "country", "state", "type"]);
  const { catalog } = await getServices();
  const items = await catalog.searchInstitutions({ ...v, region: v.region as Region | undefined, type: v.type as InstitutionType | undefined });
  const counts = Object.fromEntries(await Promise.all(items.map(async (i) => [i.id, (await catalog.searchPrograms({ institutionId: i.id })).length] as const)));

  return (
    <>
      <PageHeader title="Universities" intro="Indian institutions (central, state, deemed, private, institutes of national importance, colleges) alongside universities abroad.">
        <FilterBar
          action="/universities"
          values={v}
          placeholder="Search by name or city…"
          filters={[
            { name: "region", label: "Where", options: [{ value: "INDIA", label: "India" }, { value: "ABROAD", label: "Abroad" }] },
            { name: "country", label: "Country", options: COUNTRIES },
            { name: "state", label: "Indian state", options: INDIAN_STATES },
            { name: "type", label: "Type", options: Object.entries(INSTITUTION_TYPE_LABELS).map(([value, label]) => ({ value, label })) },
          ]}
        />
      </PageHeader>
      <div className="container-page py-8">
        <p className="muted mb-4">{items.length} institution{items.length === 1 ? "" : "s"}</p>
        {items.length === 0 ? <EmptyState title="No institutions match these filters" /> : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((i) => (
              <Link key={i.id} href={`/universities/${i.slug}`} className="card block p-5 transition hover:border-brand-200 hover:shadow">
                <div className="flex flex-wrap gap-2">
                  <Badge tone={i.country === "IN" ? "violet" : "blue"}>{countryName(i.country)}</Badge>
                  <Badge>{INSTITUTION_TYPE_LABELS[i.type]}</Badge>
                </div>
                <h2 className="mt-3 font-semibold text-slate-900">{i.name}</h2>
                <p className="text-sm text-slate-500">{i.city}{i.country === "IN" && i.regionCode ? `, ${stateName(i.regionCode)}` : ""}</p>
                <p className="mt-2 line-clamp-2 text-sm text-slate-700">{i.summary}</p>
                <p className="mt-3 text-sm font-medium text-brand-700">{counts[i.id]} program{counts[i.id] === 1 ? "" : "s"} →</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
