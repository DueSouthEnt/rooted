import { notFound } from "next/navigation";
import { FlowerDetail } from "@/components/flower-detail";
import { loadFarm, loadProfile } from "@/lib/records";
import { readStandardBedLength } from "@/lib/veg/standard-length";

export default async function FlowerInfoPage({ params }: { params: Promise<{ farmId: string; slug: string }> }) {
  const { farmId, slug } = await params;
  const [{ flowers, site, farm }, profile, defaultBedLengthM] = await Promise.all([
    loadFarm(farmId),
    loadProfile(),
    readStandardBedLength(farmId),
  ]);
  const flower = flowers.find((item) => item.slug === slug);
  if (!flower) notFound();
  return (
    <FlowerDetail
      farmId={farm.id}
      flower={flower}
      site={site}
      season={farm.season_year}
      units={profile.units === "imperial" ? "imperial" : "metric"}
      defaultBedLengthM={defaultBedLengthM}
    />
  );
}
