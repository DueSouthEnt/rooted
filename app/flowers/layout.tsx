import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SectionBlocked } from "@/components/section-blocked";
import { Shell } from "@/components/shell";
import { listFarms } from "@/lib/actions";

export default async function FlowersLayout({ children }: { children: React.ReactNode }) {
  const listed = await listFarms();
  if (!listed.approved) redirect("/waiting");
  if (!listed.enabledSections.includes("flowers")) {
    return <SectionBlocked section="flowers" enabled={listed.enabledSections} displayName={listed.displayName} />;
  }
  return (
    <Suspense>
      <Shell
        displayName={listed.displayName}
        units={listed.units === "imperial" ? "imperial" : "metric"}
        farms={listed.farms.map((farm) => ({ id: farm.id, name: farm.name }))}
        enabledSections={listed.enabledSections}
      >
        {children}
      </Shell>
    </Suspense>
  );
}
