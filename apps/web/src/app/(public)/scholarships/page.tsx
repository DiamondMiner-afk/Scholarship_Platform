import type { Metadata } from "next";
import { OpportunityListPage } from "@/components/OpportunityListPage";
import type { SearchParams } from "@/lib/params";

export const metadata: Metadata = { title: "Scholarships in India and abroad" };

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return <OpportunityListPage kind="SCHOLARSHIP" searchParams={searchParams} />;
}
