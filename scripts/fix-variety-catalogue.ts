import { readFileSync, writeFileSync } from "node:fs";
import { rotationFamilyFor } from "@/lib/veg/advice";
import { correctVariety, type CatalogueVariety } from "@/lib/veg/seed/classify-variety";
import { VEGETABLES } from "@/lib/veg/seed/vegetables";

type Variety = CatalogueVariety & {
  supplier: string;
  sourceName: string;
  sourceUrl: string;
  plantingMethod?: string;
  daysToMaturity?: number;
  daysInNursery?: number;
  harvestWindowDays?: number;
  rowsPerBed?: number;
  betweenRowCm?: number;
  yieldPer100BedFeet?: number;
  yieldUnit?: string;
  yieldIsEstimate?: boolean;
  dtmIsTypical?: boolean;
  germinationTempMin?: number | null;
  germinationTempMax?: number | null;
  germinationDaysMin?: number | null;
  germinationDaysMax?: number | null;
  sowIndoorsStart?: number | null;
  sowIndoorsEnd?: number | null;
  sowOutdoorsStart?: number | null;
  sowOutdoorsEnd?: number | null;
  transplantStart?: number | null;
  transplantEnd?: number | null;
  notes?: string;
};

const byId = new Map(VEGETABLES.map((vegetable) => [vegetable.id, vegetable]));

function inches(cm: number): number {
  return Math.round((cm / 2.54) * 10) / 10;
}

function sql(value: unknown): string {
  if (value == null) return "null";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  return `'${String(value).replaceAll("'", "''")}'`;
}

const file = new URL("../lib/veg/seed/varieties.json", import.meta.url);
const original = JSON.parse(readFileSync(file, "utf8")) as { varieties: Variety[] };
const corrected: Variety[] = [];
const removed: Variety[] = [];
const changed: { before: Variety; after: Variety }[] = [];

for (const variety of original.varieties) {
  const next = correctVariety(variety);
  if (!next) {
    removed.push(variety);
    continue;
  }
  corrected.push(next);
  if (JSON.stringify(next) !== JSON.stringify(variety)) changed.push({ before: variety, after: next });
}

const lines = [
  "-- Correct catalogue rows that were matched by part of a word, or saved with a scraped spacing.",
  "-- Safe to run more than once. Rows a grower has already planted are left in place.",
  "-- Catalogue crops have a null farm_id. A planting keeps its own copy of the spacing.",
];

if (removed.length) {
  const ids = removed.map((variety) => sql(variety.id)).join(", ");
  lines.push(
    `delete from public.veg_crops where farm_id is null and id in (${ids}) and not exists (select 1 from public.veg_plantings where crop_id = veg_crops.id);`,
  );
}

for (const { after } of changed) {
  const vegetable = byId.get(after.vegetableId);
  if (!vegetable) continue;
  const spacingCm = after.inRowSpacingCm ?? vegetable.inRowSpacingCm;
  const sowOutdoorsStart = after.sowOutdoorsStart === undefined ? vegetable.sowOutdoors?.[0] ?? null : after.sowOutdoorsStart;
  const sowOutdoorsEnd = after.sowOutdoorsEnd === undefined ? vegetable.sowOutdoors?.[1] ?? null : after.sowOutdoorsEnd;
  lines.push(
    `update public.veg_crops set name = ${sql(vegetable.name)}, cultivar = ${sql(after.cultivar)}, category = ${sql(vegetable.category)}, planting_method = ${sql(after.plantingMethod ?? vegetable.plantingMethod)}, days_to_maturity = ${sql(after.daysToMaturity ?? vegetable.daysToMaturity)}, days_in_nursery = ${sql(after.daysInNursery ?? vegetable.daysInNursery)}, harvest_window_days = ${sql(after.harvestWindowDays ?? vegetable.harvestWindowDays)}, rows_per_bed = ${sql(after.rowsPerBed ?? vegetable.rowsPerBed)}, in_row_spacing_in = ${sql(inches(spacingCm))}, yield_per_100_bed_feet = ${sql(after.yieldPer100BedFeet ?? vegetable.yieldPer100BedFeet)}, yield_unit = ${sql(after.yieldUnit ?? vegetable.yieldUnit)}, color = ${sql(vegetable.color)}, notes = ${sql(after.notes ?? vegetable.notes)}, vegetable_id = ${sql(vegetable.id)}, family = ${sql(vegetable.family)}, frost_tolerance = ${sql(vegetable.frostTolerance)}, min_soil_temp_c = ${sql(vegetable.minSoilTempC)}, between_row_cm = ${sql(after.betweenRowCm ?? vegetable.betweenRowCm)}, sow_indoors_start = ${sql(after.sowIndoorsStart ?? vegetable.sowIndoors?.[0] ?? null)}, sow_indoors_end = ${sql(after.sowIndoorsEnd ?? vegetable.sowIndoors?.[1] ?? null)}, sow_outdoors_start = ${sql(sowOutdoorsStart)}, sow_outdoors_end = ${sql(sowOutdoorsEnd)}, transplant_start = ${sql(after.transplantStart ?? vegetable.transplant?.[0] ?? null)}, transplant_end = ${sql(after.transplantEnd ?? vegetable.transplant?.[1] ?? null)}, hardiness_notes = ${sql(vegetable.notes)}, rotation_family = ${sql(rotationFamilyFor(vegetable.family, vegetable.category))} where id = ${sql(after.id)} and farm_id is null;`,
  );
}

console.log(`removed ${removed.length}`);
for (const variety of removed) console.log(`  drop ${variety.cultivar}`);
console.log(`updated ${changed.length - 0}`);
for (const { before, after } of changed) {
  if (before.vegetableId !== after.vegetableId || before.cultivar !== after.cultivar) {
    console.log(`  ${before.vegetableId} -> ${after.vegetableId}: ${after.cultivar}`);
  } else {
    console.log(`  spacing/window ${after.vegetableId}: ${after.cultivar} ${before.inRowSpacingCm ?? "-"} -> ${after.inRowSpacingCm ?? "-"}`);
  }
}

if (process.argv.includes("--write")) {
  writeFileSync(file, `${JSON.stringify({ varieties: corrected }, null, 2)}\n`);
  const migration = new URL("../supabase/migrations/20261205120000_fix_variety_catalogue.sql", import.meta.url);
  writeFileSync(migration, `${lines.join("\n")}\n`);
  console.log("wrote varieties.json and migration");
}
