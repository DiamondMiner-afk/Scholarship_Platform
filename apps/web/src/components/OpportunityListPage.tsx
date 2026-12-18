import type { Region } from "@sw/catalog";
import { COUNTRIES, FIELDS, LEVEL_OPTIONS } from "@sw/eligibility";
import { getServices } from "@/lib/server";
import { readParams, type SearchParams } from "@/lib/params";
import { FilterBar } from "./FilterBar";
import { OpportunityCard } from "./OpportunityCard";
import { EmptyState, PageHeader } from "./ui";

export async function OpportunityListPage({ kind, searchParams }: { kind: "SCHOLARSHIP" | "LOAN"; searchParams: SearchParams }) {
  const v = await readParams(searchParams, ["q", "region", "country", "level", "field", "basis"]);
  const { catalog } = await getServices();
  const items = await catalog.searchOpportunities({ kind, ...v, region: v.region as Region | undefined });
  const isLoan = kind === "LOAN";
  const action = isLoan ? "/loans" : "/scholarships";

  return (
    <>
      <PageHeader
        title={isLoan ? "Education loans" : "Scholarships"}
        intro={isLoan
          ? "Loans from Indian banks and study-abroad lenders: amount, interest range, collateral and co-signer needs."
          : "Indian and international scholarships. Open any one and check your eligibility in a minute; no account needed."}
      >
        <FilterBar
          action={action}
          values={v}
          placeholder={isLoan ? "Search loans or lenders…" : "Search scholarships or providers…"}
          filters={[
            { name: "region", label: "Where", options: [{ value: "INDIA", label: "India" }, { value: "ABROAD", label: "Abroad" }] },
            { name: "country", label: "Country", options: COUNTRIES },
            { name: "level", label: "Level", options: LEVEL_OPTIONS },
            ...(isLoan ? [] : [{ name: "field", label: "Field", options: FIELDS }]),
          ]}
        />
      </PageHeader>
      <div className="container-page py-8">
        <p className="muted mb-4">{items.length} {isLoan ? "loan" : "scholarship"}{items.length === 1 ? "" : "s"}</p>
        {items.length === 0 ? (
          <EmptyState title="Nothing matches these filters">Try removing a filter.</EmptyState>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{items.map((o) => <OpportunityCard key={o.id} o={o} />)}</div>
        )}
      </div>
    </>
  );
}
