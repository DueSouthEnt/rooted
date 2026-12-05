import { describe, expect, it } from "vitest";
import varietyFile from "@/lib/veg/seed/varieties.json";
import { classifyVariety, correctedSpacingCm, decodeCatalogueName } from "@/lib/veg/seed/classify-variety";
import { bedCountForSpan, MAX_BEDS_IN_BLOCK, MIN_BED_DRAW_ZOOM } from "@/lib/veg/bed-layout";

describe("variety filing", () => {
  it("uses whole words, so pea does not catch pear, pearl or peat", () => {
    expect(classifyVariety("Pea Kelvedon Wonder", "veg_pea")).toEqual({ action: "keep" });
    expect(classifyVariety("Aubergine Black Pearl F1", "veg_pea").action).toBe("move");
    expect(classifyVariety("Aubergine Black Pearl F1", "veg_pea")).toMatchObject({ vegetableId: "veg_aubergine" });
    expect(classifyVariety("Apple Worcester Pearmain (C)", "veg_pea")).toMatchObject({ action: "exclude" });
    expect(classifyVariety("Pear Worcester Black Pear (C)", "veg_pea")).toMatchObject({ action: "exclude" });
    expect(classifyVariety("Moorland Gold Natural Peat Alternative 40L", "veg_pea")).toMatchObject({ action: "exclude" });
    expect(classifyVariety("Flower Sweet Pea Mixed colours", "veg_pea")).toMatchObject({ action: "exclude" });
  });

  it("files sprouting crops and summer squash away from brussels sprouts and pumpkin", () => {
    expect(classifyVariety("Calabrese Green Sprouting", "veg_brussels")).toMatchObject({ vegetableId: "veg_calabrese" });
    expect(classifyVariety("Sprouting Broccoli", "veg_brussels")).toMatchObject({ vegetableId: "veg_sprouting" });
    expect(classifyVariety("Sprouting Mustard", "veg_brussels")).toMatchObject({ vegetableId: "veg_mustard" });
    expect(classifyVariety("Sprouting Radish", "veg_brussels")).toMatchObject({ vegetableId: "veg_radish" });
    expect(classifyVariety("Horseradish (Packs Of 3 Plants)", "veg_radish")).toMatchObject({ action: "exclude" });
    expect(classifyVariety("Green Manure Fodder Radish", "veg_radish")).toMatchObject({ action: "exclude" });
    expect(classifyVariety("Squash Orange Summer F1", "veg_pumpkin")).toMatchObject({ vegetableId: "veg_courgette" });
    expect(classifyVariety("Squash Patisson Blanc (Custard White)", "veg_pumpkin")).toMatchObject({ vegetableId: "veg_courgette" });
    expect(classifyVariety("Squash Butternut", "veg_pumpkin")).toMatchObject({ vegetableId: "veg_squash" });
    expect(classifyVariety("Beetroot Chioggia", "veg_beet")).toEqual({ action: "keep" });
  });

  it("decodes html names and replaces a scraped spacing that is far too tight", () => {
    expect(decodeCatalogueName("Corn Salad D&amp;#8217;Olanda")).toBe("Corn Salad D\u2019Olanda");
    expect(correctedSpacingCm("veg_aubergine", 5)).toBe(50);
    expect(correctedSpacingCm("veg_calabrese", 2)).toBe(40);
    expect(correctedSpacingCm("veg_squash", 8)).toBe(90);
    expect(correctedSpacingCm("veg_pea", 5)).toBe(5);
  });
});

describe("saved catalogue", () => {
  const varieties = varietyFile.varieties as { vegetableId: string; cultivar: string; inRowSpacingCm?: number; sowOutdoorsStart?: number }[];

  it("keeps sweet peas, trees, compost and green manures out, and files the reported varieties", () => {
    const text = varieties.map((variety) => variety.cultivar).join("\n");
    expect(text).not.toMatch(/\bSweet Pea\b|Peat Alternative|Worcester Pearmain|\bBlack Pear\b|Horseradish|Fodder Radish|Soil Extract/);
    expect(text).not.toMatch(/&amp;|#8217|#8216/);
    const pearl = varieties.find((variety) => variety.cultivar.includes("Black Pearl"));
    expect(pearl?.vegetableId).toBe("veg_aubergine");
    const calabrese = varieties.find((variety) => variety.cultivar === "Calabrese Green Sprouting");
    expect(calabrese?.vegetableId).toBe("veg_calabrese");
    expect(calabrese?.inRowSpacingCm).toBeGreaterThanOrEqual(40);
    const summer = varieties.find((variety) => variety.cultivar.includes("Orange Summer"));
    expect(summer?.vegetableId).toBe("veg_courgette");
    const patisson = varieties.find((variety) => variety.cultivar.includes("Patisson Blanc"));
    expect(patisson?.vegetableId).toBe("veg_courgette");
    for (const aubergine of varieties.filter((variety) => variety.vegetableId === "veg_aubergine")) {
      expect(aubergine.inRowSpacingCm ?? 50).toBeGreaterThanOrEqual(45);
      expect(aubergine.sowOutdoorsStart ?? null).not.toBe(1);
    }
  });
});

describe("bed block guard", () => {
  it("counts a parish-sized drag as thousands of beds, above the market-garden cap", () => {
    const count = bedCountForSpan(16602, 0.75, 0.45);
    expect(count).toBeGreaterThan(1000);
    expect(count).toBeGreaterThan(MAX_BEDS_IN_BLOCK);
    expect(MIN_BED_DRAW_ZOOM).toBeGreaterThanOrEqual(17);
    expect(bedCountForSpan(40, 0.75, 0.45)).toBeLessThan(MAX_BEDS_IN_BLOCK);
  });
});
