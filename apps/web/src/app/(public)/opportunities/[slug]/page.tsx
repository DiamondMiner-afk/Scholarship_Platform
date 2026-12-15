import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { opportunityRegion } from "@sw/catalog";
import { AwardSchedule } from "@sw/eligibility";
import { Checker } from "@/components/Checker";
import { CriteriaList } from "@/components/CriteriaTree";
import { ReportIssue } from "@/components/ReportIssue";
import { SaveToTracker } from "@/components/SaveToTracker";
import { Breadcrumbs, DeadlineBadge, Fact, RegionBadge, SourceLine } from "@/components/ui";
import { countryName, deadlineBadge, fieldName, formatDeadline, levelName, listOrAny, money, stateName } from "@/lib/format";
import { getServices } from "@/lib/server";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const { catalog } = await getServices();
  const o = await catalog.getOpportunity(slug);
  return o ? { title: o.title, description: o.summary } : {};
}

export default async function OpportunityPage({ params }: { params: Params }) {
  const { slug } = await params;
  const { catalog, checker } = await getServices();
  const o = await catalog.getOpportunity(slug);
  if (!o) notFound();

  const target = (await catalog.checkable(o.id))!;
  const questions = checker.questions(target);
  const ctx = checker.context({});
  const criteria = checker.build(o.eligibility).evaluate(ctx);
  const tiers = o.award ? new AwardSchedule(o.award, checker.rules).describeTiers(ctx) : [];
  const links = await Promise.all(
    o.links.map(async (l) => ({ inst: await catalog.getInstitution(l.institutionId), prog: l.programId ? await catalog.getProgram(l.programId) : null })),
  );
  const isLoan = o.kind === "LOAN";

  return (
    <div className="container-page py-8">
      <Breadcrumbs items={[{ href: isLoan ? "/loans" : "/scholarships", label: isLoan ? "Loans" : "Scholarships" }, { label: o.title }]} />
      <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
        <div className="space-y-6">
          <header>
            <div className="flex flex-wrap items-center gap-2">
              <RegionBadge region={opportunityRegion(o)} />
              <DeadlineBadge badge={deadlineBadge(o.closesAt)} />
            </div>
            <h1 className="h1 mt-3">{o.title}</h1>
            <p className="mt-1 text-slate-600">by {o.provider.name}</p>
            <p className="mt-4 text-slate-800">{o.summary}</p>
            <div className="mt-4"><SaveToTracker item={{ id: o.id, slug: o.slug, kind: o.kind, title: o.title, closesAt: o.closesAt ?? null }} /></div>
          </header>

          <dl className="card grid gap-4 p-5 sm:grid-cols-2">
            <Fact label="Deadline">{formatDeadline(o.closesAt)}</Fact>
            <Fact label="Study in">{listOrAny(o.countries, countryName, "Any country")}</Fact>
            <Fact label="Level">{listOrAny(o.levels, levelName)}</Fact>
            <Fact label="Field">{listOrAny(o.fields, fieldName)}</Fact>
            {!o.homeStates.includes("*") && <Fact label="Domicile">{listOrAny(o.homeStates, stateName)}</Fact>}
            {o.renewal && <Fact label="Renewal">{o.renewal}</Fact>}
          </dl>

          {tiers.length > 0 && (
            <section className="card p-5">
              <h2 className="h2">{tiers.length > 1 ? "Award bands" : "Award"}</h2>
              {tiers.length > 1 && <p className="muted mt-1">The first band you meet decides your award.</p>}
              <table className="mt-3 w-full text-sm">
                <thead><tr className="border-b border-slate-200 text-left text-slate-500"><th className="py-2 font-medium">If</th><th className="py-2 font-medium">You get</th></tr></thead>
                <tbody>
                  {tiers.map((t, i) => (
                    <tr key={i} className="border-b border-slate-100 last:border-0">
                      <td className="py-2 pr-4 text-slate-700">{t.condition}</td>
                      <td className="py-2 font-semibold text-slate-900">{t.benefit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {o.loan && (
            <section className="card p-5">
              <h2 className="h2">Loan terms</h2>
              <dl className="mt-3 grid gap-4 sm:grid-cols-2">
                <Fact label="Maximum amount">{money(o.loan.maxAmount)}</Fact>
                <Fact label="Interest rate">{o.loan.interestRate.min}% – {o.loan.interestRate.max}% a year</Fact>
                <Fact label="Without collateral">{o.loan.collateralFreeUpTo ? `Up to ${money(o.loan.collateralFreeUpTo)}` : "Collateral needed"}</Fact>
                <Fact label="Co-signer / co-borrower">{o.loan.cosignerRequired ? "Required" : "Not required"}</Fact>
                {o.loan.moratorium && <Fact label="Repayment holiday">{o.loan.moratorium}</Fact>}
                {o.loan.repaymentYears && <Fact label="Repay over">Up to {o.loan.repaymentYears} years</Fact>}
              </dl>
            </section>
          )}

          <section className="card p-5">
            <h2 className="h2">Who can apply</h2>
            <div className="mt-2"><CriteriaList node={criteria} showStatus={false} /></div>
          </section>

          {links.length > 0 && (
            <section className="card p-5">
              <h2 className="h2">Linked universities and programs</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {links.map(({ inst, prog }, i) => inst && (
                  <li key={i}>
                    {prog ? <Link href={`/programs/${prog.slug}`} className="text-brand-700 hover:underline">{prog.name}</Link> : "All programs"}
                    {" at "}
                    <Link href={`/universities/${inst.slug}`} className="text-brand-700 hover:underline">{inst.name}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="space-y-3">
            <div className="rounded-lg bg-slate-100 px-4 py-3 text-sm">
              <p className="font-semibold text-slate-900">How to apply</p>
              <p className="mt-0.5 text-slate-700">{o.howToApply}</p>
              <a href={o.source.url} target="_blank" rel="nofollow noopener" className="mt-2 inline-block font-medium text-brand-700 hover:underline">Official page →</a>
            </div>
            <SourceLine source={o.source} lastVerifiedAt={o.lastVerifiedAt} />
            <ReportIssue targetId={o.id} />
          </section>
        </div>

        <aside className="lg:sticky lg:top-20 lg:self-start">
          <Checker targetId={o.id} slug={o.slug} kind={o.kind} title={o.title} questions={questions} closesAt={o.closesAt ?? null} />
        </aside>
      </div>
    </div>
  );
}
