import Link from "next/link";
import { opportunityRegion, type Opportunity } from "@sw/catalog";
import { describeBenefit } from "@sw/eligibility";
import { countryName, deadlineBadge, listOrAny, money } from "@/lib/format";
import { Badge, DeadlineBadge, RegionBadge } from "./ui";

const BASIS: Record<Opportunity["basis"], string> = {
  MERIT: "Merit",
  NEED: "Need-based",
  MERIT_AND_NEED: "Merit + need",
  TARGETED: "Targeted",
  RANK: "Rank-based",
  LOAN: "Loan",
};

export function headlineValue(o: Opportunity): string | null {
  if (o.loan) return `Up to ${money(o.loan.maxAmount)} · ${o.loan.interestRate.min}–${o.loan.interestRate.max}%`;
  const tiers = o.award?.tiers ?? [];
  if (!tiers.length) return null;
  const top = describeBenefit(tiers[0].benefit);
  return tiers.length > 1 ? `Up to ${top}` : top;
}

export function OpportunityCard({ o }: { o: Opportunity }) {
  const value = headlineValue(o);
  return (
    <article className="card flex flex-col p-5 transition hover:border-brand-200 hover:shadow">
      <div className="flex flex-wrap items-center gap-2">
        <RegionBadge region={opportunityRegion(o)} />
        <Badge>{BASIS[o.basis]}</Badge>
        {o.award && o.award.tiers.length > 1 && <Badge tone="green">Score bands</Badge>}
        <span className="ml-auto"><DeadlineBadge badge={deadlineBadge(o.closesAt)} /></span>
      </div>
      <h3 className="mt-3 text-base font-semibold text-slate-900">
        <Link href={`/opportunities/${o.slug}`} className="hover:text-brand-700 hover:underline">{o.title}</Link>
      </h3>
      <p className="text-sm text-slate-500">{o.provider.name} · {listOrAny(o.countries, countryName, "Any country")}</p>
      <p className="mt-2 line-clamp-2 text-sm text-slate-700">{o.summary}</p>
      <div className="mt-auto flex items-center justify-between gap-3 pt-4">
        {value && <p className="text-sm font-semibold text-slate-900">{value}</p>}
        <Link href={`/opportunities/${o.slug}#check`} className="btn-ghost shrink-0 px-2 py-1">Am I eligible? →</Link>
      </div>
    </article>
  );
}
