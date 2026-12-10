import { GamePlan } from "@/components/game-plan";
import { flowerBedNameMap } from "@/lib/bed-label";
import { todayISO } from "@/lib/dates";
import { toPlantingDates } from "@/lib/plan-view";
import { loadFarm, loadPlantingsFor } from "@/lib/records";
import { sowNow } from "@/lib/schedule";
import { readStandardBedLength } from "@/lib/veg/standard-length";

export default async function PlanPage({ params }: { params: Promise<{ farmId: string }> }) {
  const { farmId } = await params;
  const [loaded, rows, defaultBedLengthM] = await Promise.all([
    loadFarm(farmId),
    loadPlantingsFor(farmId),
    readStandardBedLength(farmId),
  ]);
  const plantings = rows.flatMap((row) => {
    const dates = toPlantingDates(row, loaded.flowers);
    return dates ? [dates] : [];
  });
  const planted = new Set(plantings.map((item) => item.flowerSlug));
  const suggestions = loaded.site ? sowNow(loaded.flowers, loaded.site, todayISO()).filter((item) => !planted.has(item.flower.slug)) : [];
  const bedNames = flowerBedNameMap(loaded.beds, loaded.blocks);
  return (
    <GamePlan
      farmId={farmId}
      plantings={plantings}
      suggestions={suggestions}
      season={loaded.farm.season_year}
      bedNames={bedNames}
      flowers={loaded.flowers}
      site={loaded.site}
      defaultBedLengthM={defaultBedLengthM}
    />
  );
}
