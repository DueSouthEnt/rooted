import { describe, expect, it } from "vitest";
import { displayFlowerBedName, flowerBlockBedName } from "@/lib/bed-label";

describe("flower bed names", () => {
  it("puts a hyphen between the block and the row", () => {
    expect(flowerBlockBedName("Block 1", 1)).toBe("1-1");
    expect(flowerBlockBedName("Block 1", 2)).toBe("1-2");
    expect(flowerBlockBedName("1", 12)).toBe("1-12");
    expect(flowerBlockBedName("block 10", 3)).toBe("10-3");
  });

  it("shows an existing bed as block-row even when the stored name runs together", () => {
    expect(displayFlowerBedName({ name: "11", blockName: "Block 1", blockIndex: 1 })).toBe("1-1");
    expect(displayFlowerBedName({ name: "1 1", blockName: "1", blockIndex: 1 })).toBe("1-1");
    expect(displayFlowerBedName({ name: "Block 2 4", blockName: "Block 2", blockIndex: 4 })).toBe("2-4");
  });

  it("keeps a named block readable, and leaves a loose bed or a vegetable label alone", () => {
    expect(flowerBlockBedName("Tunnel", 2)).toBe("Tunnel-2");
    expect(displayFlowerBedName({ name: "Annual bed", blockName: null, blockIndex: null })).toBe("Annual bed");
    expect(displayFlowerBedName({ name: "4B" })).toBe("4B");
  });

  it("formats a name in the click, without a round trip", () => {
    const started = performance.now();
    let last = "";
    for (let row = 1; row <= 200; row += 1) last = flowerBlockBedName("Block 1", row);
    const ms = performance.now() - started;
    expect(last).toBe("1-200");
    expect(ms).toBeLessThan(20);
  });
});
