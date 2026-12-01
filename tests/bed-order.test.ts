import { describe, expect, it } from "vitest";
import { compareBedLabels, sortByBedLabel } from "@/lib/bed-order";
import { plantingTitle } from "@/lib/veg/crop-names";

describe("bed label order", () => {
  it("counts the number, then the letter", () => {
    const labels = ["10A", "1B", "2A", "1A", "11A", "9x", "9A"];
    expect([...labels].sort(compareBedLabels)).toEqual(["1A", "1B", "2A", "9A", "9x", "10A", "11A"]);
  });

  it("sorts a list of beds without changing the original", () => {
    const beds = [{ label: "10A" }, { label: "2A" }, { label: "1A" }];
    expect(sortByBedLabel(beds, (bed) => bed.label).map((bed) => bed.label)).toEqual(["1A", "2A", "10A"]);
    expect(beds.map((bed) => bed.label)).toEqual(["10A", "2A", "1A"]);
  });
});

describe("planting title", () => {
  it("keeps the variety when the catalogue repeats the crop name", () => {
    expect(plantingTitle("Carrot", "Carrot Nantes 2")).toBe("Carrot · Nantes 2");
    expect(plantingTitle("Beetroot", "Boltardy")).toBe("Beetroot · Boltardy");
  });
});
