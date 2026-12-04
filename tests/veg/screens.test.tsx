import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PaletteFrame } from "@/components/veg/palette-switch";
import { HarvestBoard } from "@/components/veg/harvest/harvest-board";
import { YearTimeline } from "@/components/veg/plan/year-timeline";
import type { PlantingView } from "@/lib/veg/views";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => undefined, replace: () => undefined }),
  usePathname: () => "/veg/harvest",
}));

const lettuce = {
  id: "plt-lettuce",
  cropId: "crop-lettuce",
  cropName: "Lettuce",
  cultivar: "Lettuce Oak Leaf, Red Salad Bowl",
  category: "Salad",
  color: "#6a8f4e",
  plantingMethod: "transplanted",
  daysToMaturity: 45,
  daysInNursery: 28,
  harvestWindowDays: 7,
  yieldPer100BedFeet: 90,
  dateMode: "field_planting",
  anchorDate: "2027-03-19",
  nurseryStartDate: "2027-02-19",
  fieldPlantingDate: "2027-03-19",
  firstHarvestDate: "2027-05-03",
  lastHarvestDate: "2027-05-09",
  bedFeet: 0,
  predictedYield: 0,
  yieldUnit: "heads",
  successionGroupId: null,
  successionIndex: null,
  successionCount: null,
  parentPlantingId: null,
  parentLabel: null,
  notes: "",
  seasonYear: 2027,
  frostTolerance: null,
  rotationFamily: "Lettuce and salad",
  bedsNeeded: 1,
  bedLengthM: 30.48,
  rowsPerBed: 4,
  inRowSpacingCm: 20,
  expectedRevenue: null,
  beds: [],
} as PlantingView;

describe("veg screens", () => {
  it("marks every week on the year plan and draws a guide line for each", () => {
    const html = renderToStaticMarkup(
      <YearTimeline crops={[]} blocks={[]} plantings={[]} season={2027} today="2026-12-04" frost={null} />,
    );
    const labels = html.match(/data-testid="week-labels"[\s\S]*?<\/div>/)?.[0] ?? "";
    const labelCount = labels.match(/absolute top-0/g)?.length ?? 0;
    const lines = html.match(/data-testid="week-line"/g)?.length ?? 0;
    expect(labelCount).toBeGreaterThanOrEqual(52);
    expect(lines).toBe(labelCount);
    expect(html).toContain("lg:grid-cols-[188px_minmax(0,1fr)]");
  });

  it("forecasts a blank lettuce yield from the catalogue rate and the bed length", () => {
    const html = renderToStaticMarkup(
      <HarvestBoard plantings={[lettuce]} season={2027} today="2026-12-04" initialWeek="2027-05-03" />,
    );
    expect(html).not.toContain(">0<");
    expect(html).toContain("heads");
    expect(html).toMatch(/9(?:0|[0-9.]+) heads|90/);
  });

  it("puts the palette on the veg frame instead of a fixed spruce wrapper", () => {
    const html = renderToStaticMarkup(
      <PaletteFrame>
        <p>Garden</p>
      </PaletteFrame>,
    );
    expect(html).toContain('data-palette="spruce"');
    expect(html).toContain("Garden");
  });
});
