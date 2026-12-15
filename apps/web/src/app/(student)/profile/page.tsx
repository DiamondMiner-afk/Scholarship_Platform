import type { Metadata } from "next";
import { defaultGradeConverters, EXAMS } from "@sw/scores";
import { ProfileForm } from "@/components/ProfileForm";
import { PageHeader } from "@/components/ui";
import { getServices } from "@/lib/server";

export const metadata: Metadata = { title: "My profile" };

export default async function ProfilePage() {
  const { catalog } = await getServices();
  const [programs, custom] = await Promise.all([catalog.searchPrograms(), catalog.customAttributes()]);
  const labels = await catalog.labels(programs.map((p) => p.id));
  return (
    <>
      <PageHeader title="My profile" intro="Enter your details once. We use them to pre-fill every eligibility check and to build your match list." />
      <div className="container-page py-8">
        <ProfileForm
          gradeSystems={defaultGradeConverters().systems()}
          exams={EXAMS}
          programs={programs.map((p) => ({ value: p.id, label: labels[p.id] ?? p.name }))}
          customAttributes={custom}
        />
      </div>
    </>
  );
}
