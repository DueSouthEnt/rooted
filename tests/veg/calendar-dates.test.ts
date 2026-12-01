import { describe, expect, it } from "vitest";
import { addDaysISO, asCalendarDate, calendarDateInZone, todayISO } from "@/lib/veg/dates";
import { composePlantingDates } from "@/lib/veg/planting-form";

describe("calendar dates stay on the day that was written", () => {
  const march2At0030UtcPlus2 = new Date("2026-03-02T00:30:00+02:00");
  const march2At0030UtcMinus5 = new Date("2026-03-02T00:30:00-05:00");

  it("keeps 2 March in UTC+2, including just after midnight", () => {
    expect(calendarDateInZone(march2At0030UtcPlus2, "Africa/Johannesburg")).toBe("2026-03-02");
  });

  it("keeps 2 March in UTC-5, including just after midnight", () => {
    expect(calendarDateInZone(march2At0030UtcMinus5, "America/New_York")).toBe("2026-03-02");
  });

  it("uses the local calendar day rather than the UTC timestamp", () => {
    const localMarch2 = new Date(2026, 2, 2, 0, 30);
    expect(todayISO(localMarch2)).toBe("2026-03-02");
    expect(calendarDateInZone(march2At0030UtcPlus2, "UTC")).toBe("2026-03-01");
    expect(calendarDateInZone(march2At0030UtcMinus5, "UTC")).toBe("2026-03-02");
  });

  it("reads a date-only string and a midnight timestamp as the same calendar day", () => {
    expect(asCalendarDate("2026-03-02")).toBe("2026-03-02");
    expect(asCalendarDate("2026-03-02T00:00:00.000Z")).toBe("2026-03-02");
    expect(asCalendarDate("2026-03-02T00:00:00-05:00")).toBe("2026-03-02");
    expect(asCalendarDate("2026-03-02T00:00:00+02:00")).toBe("2026-03-02");
  });

  it("rounds a beetroot sown on 2 March 2026 through 4 nursery weeks without moving the day", () => {
    const dates = composePlantingDates({
      method: "transplanted",
      nurserySowDate: "2026-03-02",
      daysInNursery: 28,
      fieldDate: "2026-12-01",
      daysToMaturity: 55,
      harvestWindow: 3,
      harvestWindowUnit: "weeks",
      manualFieldDate: null,
      manualFirstHarvest: null,
      manualLastHarvest: null,
    });
    expect(dates.nurseryStartDate).toBe("2026-03-02");
    expect(dates.fieldPlantingDate).toBe(addDaysISO("2026-03-02", 28));
    expect(dates.fieldPlantingDate).toBe("2026-03-30");
    expect(dates.firstHarvestDate).toBe("2026-05-24");
    expect(asCalendarDate(dates.nurseryStartDate)).toBe("2026-03-02");
    expect(asCalendarDate(dates.fieldPlantingDate)).toBe("2026-03-30");
  });
});
