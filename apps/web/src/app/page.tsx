import Link from "next/link";
import { getServices } from "@/lib/server";
import { OpportunityCard } from "@/components/OpportunityCard";

export const revalidate = 3600;

export default async function Home() {
  const { catalog } = await getServices();
  const [scholarships, loans, institutions] = await Promise.all([
    catalog.searchOpportunities({ kind: "SCHOLARSHIP" }),
    catalog.searchOpportunities({ kind: "LOAN" }),
    catalog.searchInstitutions(),
  ]);
  const closingSoon = [...scholarships]
    .filter((o) => o.closesAt)
    .sort((a, b) => a.closesAt!.at.localeCompare(b.closesAt!.at))
    .slice(0, 3);

  return (
    <>
      <section className="border-b border-slate-200 bg-gradient-to-b from-brand-50 to-white">
        <div className="container-page grid gap-10 py-14 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold text-brand-700">India & abroad · Scholarships · Loans · Universities</p>
            <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">Which scholarships am I eligible for, with my scores?</h1>
            <p className="mt-4 max-w-xl text-lg text-slate-600">
              Add your marks and exam scores once, or upload your resume. We check them against each scholarship&apos;s published rules and show what you qualify for and how much it pays.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/profile#resume" className="btn-primary px-5 py-3 text-base">Upload my resume</Link>
              <Link href="/profile" className="btn-secondary px-5 py-3 text-base">Enter my details</Link>
            </div>
            <p className="mt-3 text-sm text-slate-500">No account needed. Or <Link href="/scholarships" className="font-medium text-brand-700 hover:underline">browse scholarships</Link> and check any one.</p>
          </div>
          <div className="card p-6">
            <p className="text-sm font-semibold text-slate-900">How it works</p>
            <ol className="mt-4 space-y-4">
              {[
                ["Tell us about you", "Marks in your own system (percentage, CGPA, GPA, IB, A-levels) and exams like JEE, NEET, CUET, CAT, IELTS, GRE, SAT."],
                ["We check the rules", "Each criterion is shown as met ✓, not met ✗, or missing information ?. Rules decide eligibility, not AI."],
                ["See your award", "For score-based scholarships, see the exact band you fall in, then save it to your tracker."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
                  <div><p className="font-medium text-slate-900">{t}</p><p className="text-sm text-slate-600">{d}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="container-page grid gap-4 py-10 sm:grid-cols-3">
        {[
          { href: "/scholarships", n: scholarships.length, l: "Scholarships", d: "Government, university, corporate and trust awards" },
          { href: "/loans", n: loans.length, l: "Education loans", d: "Indian banks and study-abroad lenders" },
          { href: "/universities", n: institutions.length, l: "Universities", d: "Indian and foreign institutions with programs" },
        ].map((s) => (
          <Link key={s.href} href={s.href} className="card p-5 transition hover:border-brand-200 hover:shadow">
            <p className="text-3xl font-bold text-slate-900">{s.n}</p>
            <p className="font-semibold text-slate-900">{s.l}</p>
            <p className="text-sm text-slate-600">{s.d}</p>
          </Link>
        ))}
      </section>

      {closingSoon.length > 0 && (
        <section className="container-page">
          <div className="flex items-end justify-between">
            <h2 className="text-xl font-bold text-slate-900">Closing soon</h2>
            <Link href="/scholarships" className="text-sm font-medium text-brand-700 hover:underline">All scholarships →</Link>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-3">{closingSoon.map((o) => <OpportunityCard key={o.id} o={o} />)}</div>
        </section>
      )}
    </>
  );
}
