import { describe, expect, it } from "vitest";
import { comparePlantingName, groupTray } from "@/components/year-timeline";
import type { PlantingDates } from "@/lib/schedule";

function planting(name: string, variety: string, extra: Partial<PlantingDates> = {}): PlantingDates {
  return {
    id: `${name}-${variety}`,
    flowerSlug: name.toLowerCase(),
    flowerName: name,
    colour: "#c45b86",
    variety,
    method: "direct",
    nurseryStart: null,
    fieldDate: "2026-05-01",
    bloomStart: "2026-07-01",
    bloomEnd: "2026-08-01",
    liftDate: null,
    firstBloomYear: 2026,
    spansYears: false,
    bedId: null,
    ...extra,
  };
}

describe("unplaced planting order", () => {
  it("sorts by flower name, then variety, ignoring capitals", () => {
    expect(comparePlantingName({ flowerName: "cosmos", variety: "Sensation" }, { flowerName: "Dahlia", variety: "Cafe" })).toBeLessThan(0);
    expect(comparePlantingName({ flowerName: "Sweet pea", variety: "Cupani" }, { flowerName: "Sweet pea", variety: "Erewhon" })).toBeLessThan(0);
  });

  it("keeps a succession together and puts the group in the same A to Z place", () => {
    const ordered = groupTray([
      planting("Zinnia", "Benary"),
      planting("Cosmos", "Sensation", { successionGroup: "cos", successionIndex: 2 }),
      planting("Ammi", "Graceland"),
      planting("Cosmos", "Sensation", { id: "cosmos-1", successionGroup: "cos", successionIndex: 1 }),
    ]);
    expect(ordered.map((item) => (item.kind === "single" ? item.planting.flowerName : item.plantings.map((row) => row.successionIndex).join(",")))).toEqual([
      "Ammi",
      "1,2",
      "Zinnia",
    ]);
  });
});
