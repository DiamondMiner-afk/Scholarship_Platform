import type { Metadata } from "next";
import { MatchList } from "@/components/MatchList";
import { PageHeader } from "@/components/ui";
import { getServices } from "@/lib/server";

export const metadata: Metadata = { title: "My matches" };

export default async function MatchesPage() {
  const { checker } = await getServices();
  const attrLabels = Object.fromEntries(checker.dictionary.all().map((a) => [a.key, a.label]));
  return (
    <>
      <PageHeader title="My matches" intro="Every scholarship and loan you qualify for, in India and abroad, ranked by deadline, award value and how closely it fits you." />
      <div className="container-page py-8"><MatchList attrLabels={attrLabels} /></div>
    </>
  );
}
