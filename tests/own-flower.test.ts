import { describe, expect, it } from "vitest";
import { recommend } from "@/lib/recommend";
import { scheduleFlower } from "@/lib/schedule";
import { buildOwnFlower, missingOwnFlowerTable } from "@/lib/own-flower";
import type { SitePlan } from "@/lib/tasks";

const site: SitePlan = {
  seasonYear: 2026,
  hemisphere: "north",
  frostFree: false,
  occasionalFrost: false,
  anchored: true,
  lastSpringFrost: "2026-05-01",
  firstAutumnFrost: "2026-10-15",
  seasonLengthDays: 167,
  usdaZone: "8b",
  rhs: "H4",
  summer: "mild",
  tropical: false,
};

describe("own flowers", () => {
  it("asks for a name and fills the rest", () => {
    expect(buildOwnFlower({ name: "  " })).toEqual({ error: "Give the flower a name." });
    const made = buildOwnFlower({ name: "Sweet sultan", variety: "Imperialis", sowMethod: "indoor", daysToFlower: 90 });
    expect("flower" in made).toBe(true);
    if (!("flower" in made)) return;
    expect(made.flower.commonName).toBe("Sweet sultan");
    expect(made.flower.varieties).toBe("Imperialis");
    expect(made.flower.userCreated).toBe(true);
    expect(made.flower.slug.startsWith("own-sweet-sultan-")).toBe(true);
    expect(made.flower.daysFromPlantToBloom).toBe(90);
    expect(made.flower.indoorWeeksBeforeFrost).toBe(6);
    expect(scheduleFlower(made.flower, site).method).toBe("indoor");
  });

  it("keeps the same slug when you edit, and scores it like any other flower", () => {
    const made = buildOwnFlower({ name: "Cosmos", slug: "own-cosmos-keep", sowMethod: "direct", directSowWeeksAfterFrost: 2 });
    if (!("flower" in made)) throw new Error("expected a flower");
    const edited = buildOwnFlower({ name: "Cosmos", slug: made.flower.slug, notes: "Pinch once." });
    if (!("flower" in edited)) throw new Error("expected an edit");
    expect(edited.flower.slug).toBe("own-cosmos-keep");
    expect(edited.flower.notes).toBe("Pinch once.");
    const ranked = recommend([made.flower], site);
    expect(ranked).toHaveLength(1);
    expect(ranked[0]?.flower.slug).toBe("own-cosmos-keep");
  });

  it("notices when the own-flowers table has not been created", () => {
    expect(missingOwnFlowerTable(null)).toBe(false);
    expect(missingOwnFlowerTable({ code: "PGRST205", message: "Could not find the table public.farm_flowers" })).toBe(true);
    expect(missingOwnFlowerTable({ message: "relation farm_flowers does not exist" })).toBe(true);
    expect(missingOwnFlowerTable({ message: "permission denied" })).toBe(false);
  });
});
