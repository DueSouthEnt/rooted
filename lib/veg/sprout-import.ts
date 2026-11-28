import { eq, getDb } from "@/lib/veg/memory";
import { beds, blocks, crops, farmSettings, plantingBeds, plantings, tasks } from "@/lib/veg/tables";
import { rotationFamilyFor } from "@/lib/veg/advice";
import { spanWidthForCount } from "@/lib/veg/bed-layout";
import { standardBedLengthMetres } from "@/lib/veg/bed-length";
import { ukCropName } from "@/lib/veg/crop-names";
import { diffDays } from "@/lib/veg/dates";
import { tasksForPlanting } from "@/lib/veg/planning";
import sheet from "@/lib/veg/seed/sprout-2026.json";
import { vegetableForName } from "@/lib/veg/seed/vegetables";
import { toFeet } from "@/lib/veg/units";
import type { ActionResult } from "@/lib/veg/mutations";

export type SproutRun = [string, string, string];
export type SproutRow = { bed: string; crop: string; runs: SproutRun[] };

export type PlannedPlanting = {
  id: string;
  bed: string;
  name: string;
  cultivar: string;
  method: "direct_seeded" | "transplanted";
  nurseryStart: string | null;
  fieldDate: string;
  firstHarvest: string;
  lastHarvest: string;
  daysInNursery: number;
  successionIndex: number;
  successionCount: number;
  groupId: string;
  perennial: boolean;
  notes: string;
};

const ALIASES: [string, string][] = [
  ["elephant garlic", "Garlic"],
  ["swiss chard", "Swiss chard"],
  ["green onion", "Spring onion"],
  ["bush beans", "French bean"],
  ["bush bean", "French bean"],
  ["kohl rabi", "Kohlrabi"],
  ["bok choy", "Pak choi"],
  ["artichoke", "Globe artichoke"],
  ["beetroot", "Beetroot"],
  ["beets", "Beetroot"],
  ["carrots", "Carrot"],
  ["carrot", "Carrot"],
  ["lettuce", "Lettuce"],
  ["kale", "Kale"],
  ["coriander", "Coriander"],
  ["rhubarb", "Rhubarb"],
  ["spinach", "Spinach"],
  ["radish", "Radish"],
  ["celery", "Celery"],
  ["turnip", "Turnip"],
  ["onion", "Onion"],
];

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function tidy(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function parseCropLabel(label: string): { name: string; cultivar: string }[] {
  return label
    .split(",")
    .map((part) => parseOne(part.trim()))
    .filter((item) => item.name);
}

function parseOne(part: string): { name: string; cultivar: string } {
  const dashed = part.split(/\s+-\s+/);
  const head = dashed[0] ?? part;
  const tail = dashed.length >= 2 ? dashed.slice(1).join(" - ") : "";
  const lower = head.toLowerCase();
  const aliases = [...ALIASES].sort((a, b) => b[0].length - a[0].length);
  for (const [alias, name] of aliases) {
    if (lower === alias) return { name, cultivar: tidy(tail) || fallbackCultivar(name, part) };
    if (lower.startsWith(`${alias} `)) {
      return { name, cultivar: tidy(tail || head.slice(alias.length)) || fallbackCultivar(name, part) };
    }
  }
  return { name: tidy(head), cultivar: tidy(tail) || tidy(head) };
}

function fallbackCultivar(name: string, original: string): string {
  if (/elephant/i.test(original)) return "Elephant";
  if (name === "Globe artichoke") return "Globe";
  if (name === "Rhubarb") return "Rhubarb";
  return name;
}

export function splitSequences(runs: SproutRun[]): SproutRun[][] {
  const sequences: SproutRun[][] = [];
  let current: SproutRun[] | null = null;
  for (const run of runs) {
    if (run[0] === "NS" || run[0] === "DS") {
      if (current) sequences.push(current);
      current = [run];
    } else if (current) current.push(run);
  }
  if (current) sequences.push(current);
  return sequences;
}

function datesFrom(sequence: SproutRun[]) {
  const nursery = sequence.find((run) => run[0] === "NS");
  const direct = sequence.find((run) => run[0] === "DS");
  const field = sequence.find((run) => run[0] === "Field");
  const harvest = sequence.find((run) => run[0] === "Harvest");
  const fieldDate = field?.[1] ?? direct?.[1] ?? nursery?.[1];
  if (!fieldDate) return null;
  const nurseryStart = nursery?.[1] ?? null;
  const firstHarvest = harvest?.[1] ?? field?.[2] ?? fieldDate;
  const lastHarvest = harvest?.[2] ?? firstHarvest;
  return {
    method: nursery ? ("transplanted" as const) : ("direct_seeded" as const),
    nurseryStart,
    fieldDate,
    firstHarvest,
    lastHarvest: lastHarvest < firstHarvest ? firstHarvest : lastHarvest,
    daysInNursery: nurseryStart ? Math.max(0, diffDays(fieldDate, nurseryStart)) : 0,
  };
}

function bedSort(left: string, right: string): number {
  const a = /^(\d+)([A-Z])$/.exec(left);
  const b = /^(\d+)([A-Z])$/.exec(right);
  if (!a || !b) return left.localeCompare(right);
  return Number(a[1]) - Number(b[1]) || a[2].localeCompare(b[2]);
}

export function planSproutImport(rows: SproutRow[] = sheet as SproutRow[]): { beds: string[]; plantings: PlannedPlanting[] } {
  const bedCodes = new Set<string>();
  const planned: PlannedPlanting[] = [];
  rows.forEach((row, rowIndex) => {
    if (!/^\d+[A-Z]$/.test(row.bed) || row.bed.startsWith("10")) return;
    bedCodes.add(row.bed);
    const cropsInRow = parseCropLabel(row.crop);
    const sequences = splitSequences(row.runs);
    const perennial = sequences.length === 0 && /artichoke|elephant garlic|rhubarb/i.test(row.crop);
    for (const crop of cropsInRow) {
      const cropKey = slug(`${crop.name}-${crop.cultivar || crop.name}`);
      const groupId = `sprout2026-${row.bed}-${cropKey}-r${rowIndex}`;
      if (perennial) {
        planned.push({
          id: `${groupId}-perennial`,
          bed: row.bed,
          name: crop.name,
          cultivar: crop.cultivar || crop.name,
          method: "direct_seeded",
          nurseryStart: null,
          fieldDate: "2026-03-02",
          firstHarvest: "2026-05-04",
          lastHarvest: "2026-10-26",
          daysInNursery: 0,
          successionIndex: 1,
          successionCount: 1,
          groupId,
          perennial: true,
          notes: "Perennial. Imported from Sprout Logic 2026. The sheet had no weekly dates.",
        });
        continue;
      }
      sequences.forEach((sequence, index) => {
        const dates = datesFrom(sequence);
        if (!dates) return;
        planned.push({
          id: `${groupId}-s${index + 1}`,
          bed: row.bed,
          name: crop.name,
          cultivar: crop.cultivar || crop.name,
          successionIndex: index + 1,
          successionCount: sequences.length,
          groupId,
          perennial: false,
          notes: "Imported from Sprout Logic 2026.",
          ...dates,
        });
      });
    }
  });
  return { beds: [...bedCodes].sort(bedSort), plantings: planned };
}

export function importSproutHistory(): ActionResult<{ beds: number; plantings: number; skipped: number }> {
  const plan = planSproutImport();
  const db = getDb();
  const now = new Date().toISOString();
  const lengthM = standardBedLengthMetres(db.select().from(farmSettings).all()[0]?.standardBedLengthM);
  const existingBeds = db.select().from(beds).all();
  const existingBlocks = db.select().from(blocks).all();
  const existingCrops = db.select().from(crops).all();
  const existingPlantings = new Set(db.select().from(plantings).all().map((row) => row.id));
  const bedIdByLabel = new Map(existingBeds.map((bed) => [bed.label, bed.id]));
  let createdBeds = 0;
  let createdPlantings = 0;
  let skipped = 0;

  db.transaction((tx) => {
    const blockIdByNumber = new Map<string, string>();
    for (const code of plan.beds) {
      const match = /^(\d+)([A-Z])$/.exec(code);
      if (!match) continue;
      const number = match[1];
      const letter = match[2];
      if (!number || !letter) continue;
      let blockId = blockIdByNumber.get(number);
      if (!blockId) {
        const named = existingBlocks.find((block) => block.name === `Block ${number}`) ?? existingBlocks.find((block) => block.id === `sprout2026-block-${number}`);
        const resolved = named?.id ?? `sprout2026-block-${number}`;
        if (!named) {
          const inBlock = plan.beds.filter((bed) => /^(\d+)([A-Z])$/.exec(bed)?.[1] === number);
          const across = Math.max(1, ...inBlock.map((bed) => bed.charCodeAt(bed.length - 1) - 64));
          const width = spanWidthForCount(across, 1.2, 0.45, "m");
          const sortOrder = tx.select().from(blocks).all().reduce((max, block) => Math.max(max, block.sortOrder), -1) + 1;
          tx.insert(blocks)
            .values({
              id: resolved,
              name: `Block ${number}`,
              type: "open_field",
              bedLength: lengthM,
              bedWidth: 1.2,
              pathWidth: 0.45,
              unit: "m",
              notes: "Imported from Sprout Logic 2026.",
              sortOrder,
              farmAreaId: null,
              centerLat: 51.75 + Number(number) * 0.002,
              centerLng: -1.26,
              rotationDeg: 0,
              spanLengthM: lengthM,
              spanWidthM: width,
              createdAt: now,
              updatedAt: now,
            })
            .run();
        }
        blockId = resolved;
        blockIdByNumber.set(number, resolved);
      }
      if (!blockId || bedIdByLabel.has(code)) continue;
      {
        const id = `sprout2026-bed-${code}`;
        tx.insert(beds)
          .values({
            id,
            blockId,
            label: code,
            position: letter.charCodeAt(0) - 65,
            length: lengthM,
            width: 1.2,
            createdAt: now,
            updatedAt: now,
          })
          .run();
        bedIdByLabel.set(code, id);
        createdBeds += 1;
      }
    }

    const cropId = new Map<string, string>();
    for (const item of plan.plantings) {
      const key = `${ukCropName(item.name).toLowerCase()}|${item.cultivar.toLowerCase()}`;
      if (cropId.has(key)) continue;
      const found = existingCrops.find(
        (crop) => ukCropName(crop.name).toLowerCase() === ukCropName(item.name).toLowerCase() && crop.cultivar.toLowerCase() === item.cultivar.toLowerCase(),
      );
      if (found) {
        cropId.set(key, found.id);
        continue;
      }
      const id = `sprout2026-crop-${slug(`${item.name}-${item.cultivar}`)}`;
      const already = existingCrops.find((crop) => crop.id === id) ?? tx.select().from(crops).where(eq(crops.id, id)).get();
      if (already) {
        cropId.set(key, already.id);
        continue;
      }
      const vegetable = vegetableForName(item.name);
      tx.insert(crops)
        .values({
          id,
          name: vegetable?.name ?? item.name,
          cultivar: item.cultivar,
          category: vegetable?.category ?? "Other",
          plantingMethod: vegetable?.plantingMethod ?? item.method,
          daysToMaturity: vegetable?.daysToMaturity ?? 60,
          daysInNursery: vegetable?.daysInNursery ?? item.daysInNursery,
          harvestWindowDays: vegetable?.harvestWindowDays ?? 21,
          rowsPerBed: vegetable?.rowsPerBed ?? 3,
          inRowSpacingIn: vegetable ? Math.round((vegetable.inRowSpacingCm / 2.54) * 10) / 10 : 6,
          yieldPer100BedFeet: vegetable?.yieldPer100BedFeet ?? 0,
          yieldUnit: vegetable?.yieldUnit ?? "bunches",
          color: vegetable?.color ?? "#4E5C34",
          notes: "Added while importing the 2026 sheet.",
          vegetableId: vegetable?.id ?? null,
          family: vegetable?.family ?? null,
          rotationFamily: rotationFamilyFor(vegetable?.family, vegetable?.category),
          frostTolerance: vegetable?.frostTolerance ?? null,
          minSoilTempC: vegetable?.minSoilTempC ?? null,
          supplier: null,
          sourceName: "Sprout Logic 2026",
          sourceUrl: null,
          userCreated: 1,
          createdAt: now,
          updatedAt: now,
        })
        .run();
      cropId.set(key, id);
    }

    for (const item of plan.plantings) {
      if (existingPlantings.has(item.id)) {
        skipped += 1;
        continue;
      }
      const varietyId = cropId.get(`${ukCropName(item.name).toLowerCase()}|${item.cultivar.toLowerCase()}`);
      const bedId = bedIdByLabel.get(item.bed);
      if (!varietyId || !bedId) continue;
      const crop = tx.select().from(crops).where(eq(crops.id, varietyId)).get();
      tx.insert(plantings)
        .values({
          id: item.id,
          cropId: varietyId,
          seasonYear: Number(item.fieldDate.slice(0, 4)) || 2026,
          plantingMethod: item.method,
          dateMode: "field_planting",
          anchorDate: item.fieldDate,
          nurseryStartDate: item.nurseryStart,
          fieldPlantingDate: item.fieldDate,
          firstHarvestDate: item.firstHarvest,
          lastHarvestDate: item.lastHarvest,
          predictedYield: 0,
          yieldUnit: crop?.yieldUnit ?? "bunches",
          notes: item.notes,
          bedsNeeded: 1,
          bedLengthM: lengthM,
          rowsPerBed: crop?.rowsPerBed ?? 3,
          inRowSpacingCm: Math.round((crop?.inRowSpacingIn ?? 6) * 2.54),
          expectedRevenue: null,
          usedDaysToMaturity: crop?.daysToMaturity ?? 60,
          usedDaysInNursery: item.daysInNursery,
          usedHarvestWindowDays: Math.max(1, diffDays(item.lastHarvest, item.firstHarvest) + 1),
          successionGroupId: item.successionCount > 1 ? item.groupId : null,
          successionIndex: item.successionCount > 1 ? item.successionIndex : null,
          successionCount: item.successionCount > 1 ? item.successionCount : null,
          bedFeet: toFeet(lengthM, "m"),
          createdAt: now,
          updatedAt: now,
        })
        .run();
      tx.insert(plantingBeds).values({ plantingId: item.id, bedId }).run();
      const drafts = tasksForPlanting({
        cropName: item.name,
        cultivar: item.cultivar,
        plantingMethod: item.method,
        nurseryStartDate: item.nurseryStart,
        daysInNursery: item.daysInNursery,
        fieldPlantingDate: item.fieldDate,
        firstHarvestDate: item.firstHarvest,
        lastHarvestDate: item.lastHarvest,
        bedLabels: [item.bed],
      });
      for (const draft of drafts) {
        tx.insert(tasks)
          .values({
            id: `${item.id}-${draft.taskKey}`,
            plantingId: item.id,
            taskKey: draft.taskKey,
            title: draft.title,
            taskType: draft.taskType,
            dueDate: draft.dueDate,
            status: "open",
            notes: "",
            completedAt: null,
            createdAt: now,
            updatedAt: now,
          })
          .run();
      }
      existingPlantings.add(item.id);
      createdPlantings += 1;
    }
  });

  return { ok: true, data: { beds: createdBeds, plantings: createdPlantings, skipped } };
}
