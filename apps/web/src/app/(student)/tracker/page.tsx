import type { Metadata } from "next";
import { TrackerBoard } from "@/components/TrackerBoard";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Application tracker" };

export default function TrackerPage() {
  return (
    <>
      <PageHeader title="Application tracker" intro="Everything you've saved, sorted by deadline, with status and a document checklist." />
      <div className="container-page py-8"><TrackerBoard /></div>
    </>
  );
}
