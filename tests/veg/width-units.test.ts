import { describe, expect, it } from "vitest";
import { lengthDisplayToM, lengthMToDisplay, widthCmToDisplay, widthDisplayToCm } from "@/lib/units";
import { crossWidthToMetres, crossWidthToStored, displayCrossWidth } from "@/lib/veg/units";

describe("bed and path widths", () => {
  it("shows inches when the length unit is feet, and centimetres when it is metres", () => {
    expect(displayCrossWidth(2.5, "ft")).toBe(30);
    expect(displayCrossWidth(1.25, "ft")).toBe(15);
    expect(displayCrossWidth(0.75, "m")).toBe(75);
    expect(displayCrossWidth(0.35, "m")).toBe(35);
    expect(crossWidthToStored(30, "ft")).toBeCloseTo(2.5, 5);
    expect(crossWidthToMetres(30, "ft")).toBeCloseTo(0.762, 3);
    expect(crossWidthToMetres(75, "m")).toBeCloseTo(0.75, 5);
  });

  it("keeps flower block storage in centimetres while the screen uses inches", () => {
    expect(widthCmToDisplay(76, "imperial")).toBe(30);
    expect(widthDisplayToCm(30, "imperial")).toBe(76);
    expect(widthCmToDisplay(75, "metric")).toBe(75);
    expect(widthDisplayToCm(35, "metric")).toBe(35);
    expect(lengthMToDisplay(30, "metric")).toBe(30);
    expect(lengthDisplayToM(100, "imperial")).toBeCloseTo(30.48, 2);
  });
});
