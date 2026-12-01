import { describe, expect, it } from "vitest";
import { parseCropLabel, planSproutImport, splitSequences } from "@/lib/veg/sprout-import";
import { rotationFamilyFor } from "@/lib/veg/advice";
import { successionOffsets } from "@/lib/veg/planting-form";

describe("2026 sprout import", () => {
  const plan = planSproutImport();

  it("skips the polytunnel and keeps lettered bed codes, including 6I", () => {
    expect(plan.beds.some((bed) => bed.startsWith("10"))).toBe(false);
    expect(plan.beds).toContain("1A");
    expect(plan.beds).toContain("6I");
    expect(plan.beds).toContain("8H");
  });

  it("turns each nursery-to-harvest run into a succession and ignores an empty header row", () => {
    const lettuce = plan.plantings.filter((planting) => planting.bed === "1A" && planting.name === "Lettuce");
    expect(lettuce).toHaveLength(3);
    expect(lettuce[0]).toMatchObject({
      method: "transplanted",
      nurseryStart: "2026-03-30",
      fieldDate: "2026-04-27",
      firstHarvest: "2026-05-18",
      lastHarvest: "2026-05-25",
      successionIndex: 1,
      successionCount: 3,
    });
    expect(lettuce[1].fieldDate).toBe("2026-07-20");
    expect(lettuce[2].nurseryStart).toBe("2026-09-14");
  });

  it("splits a combined crop label into two plantings that share the dates", () => {
    expect(parseCropLabel("Celery - Tango, Turnip Silky Sweet")).toEqual([
      { name: "Celery", cultivar: "Tango" },
      { name: "Turnip", cultivar: "Silky Sweet" },
    ]);
    const shared = plan.plantings.filter((planting) => planting.bed === "7A" && planting.fieldDate === "2026-07-06");
    expect(shared.map((planting) => planting.name).sort()).toEqual(["Celery", "Turnip"]);
    expect(shared.every((planting) => planting.firstHarvest === "2026-08-10")).toBe(true);
  });

  it("records beds with no weeks as perennials", () => {
    const artichoke = plan.plantings.find((planting) => planting.bed === "5A");
    expect(artichoke?.perennial).toBe(true);
    expect(artichoke?.name).toBe("Globe artichoke");
    expect(plan.plantings.find((planting) => planting.bed === "5C")?.name).toBe("Rhubarb");
  });

  it("keeps the same ids when the sheet is read again", () => {
    expect(planSproutImport().plantings.map((planting) => planting.id)).toEqual(plan.plantings.map((planting) => planting.id));
  });

  it("starts a new succession at the next nursery or direct sowing", () => {
    const sequences = splitSequences([
      ["NS", "2026-03-09", "2026-04-27"],
      ["Field", "2026-05-04", "2026-06-22"],
      ["Harvest", "2026-06-29", "2026-07-20"],
      ["DS", "2026-09-28", "2026-09-28"],
      ["Field", "2026-10-05", "2026-11-02"],
      ["Harvest", "2026-11-09", "2026-11-23"],
    ]);
    expect(sequences).toHaveLength(2);
    expect(sequences[1][0][0]).toBe("DS");
  });
});

describe("rotation families", () => {
  it("maps botanical families onto the nine rotation groups", () => {
    expect(rotationFamilyFor("Brassicaceae", "Brassicas")).toBe("Brassicas");
    expect(rotationFamilyFor("Apiaceae", "Roots")).toBe("Umbellifers");
    expect(rotationFamilyFor("Amaranthaceae", "Roots")).toBe("Beet and chard");
    expect(rotationFamilyFor("Asteraceae", "Greens")).toBe("Lettuce and salad");
    expect(rotationFamilyFor("Asteraceae", "Perennials")).toBe("Other or perennial");
    expect(rotationFamilyFor("Poaceae", "Fruiting")).toBe("Other or perennial");
  });
});

describe("succession spacing", () => {
  it("starts the next harvest as the previous one ends", () => {
    expect(successionOffsets(3, 21)).toEqual([0, 21, 42]);
    expect(successionOffsets(1, 14)).toEqual([0]);
  });
});
