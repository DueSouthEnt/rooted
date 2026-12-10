import { defineFlower, type Flower, type SowMethod } from "@/lib/flower";

const METHODS: SowMethod[] = ["direct", "indoor", "either", "tuber", "bulb", "corm", "crown", "division"];

export interface OwnFlowerDraft {
  name: string;
  variety?: string;
  sowMethod?: string;
  indoorWeeksBeforeFrost?: number | null;
  transplantWeeksAfterFrost?: number | null;
  directSowWeeksAfterFrost?: number | null;
  daysToFlower?: number | null;
  bloomWeeks?: number | null;
  spacingCm?: number | null;
  rowSpacingCm?: number | null;
  successionWeeks?: number | null;
  successions?: number | null;
  notes?: string;
  slug?: string;
}

export function missingOwnFlowerTable(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false;
  const message = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
  return message.includes("42p01") || message.includes("pgrst205") || message.includes("farm_flowers");
}

export function buildOwnFlower(draft: OwnFlowerDraft): { flower: Flower } | { error: string } {
  const name = draft.name.trim();
  if (!name) return { error: "Give the flower a name." };
  const sowMethod = METHODS.includes(draft.sowMethod as SowMethod) ? (draft.sowMethod as SowMethod) : "either";
  const days = clamp(draft.daysToFlower, 20, 200, 70);
  const bloom = clamp(draft.bloomWeeks, 1, 30, 8);
  const spacing = clamp(draft.spacingCm, 5, 120, 25);
  const rows = clamp(draft.rowSpacingCm, 5, 150, 30);
  const indoor = sowMethod === "direct" ? null : optionalWeeks(draft.indoorWeeksBeforeFrost, sowMethod === "indoor" || sowMethod === "either" ? 6 : null);
  const transplant = optionalWeeks(draft.transplantWeeksAfterFrost, sowMethod === "direct" ? null : 0);
  const direct = sowMethod === "indoor" ? null : optionalWeeks(draft.directSowWeeksAfterFrost, 0);
  const succession = draft.successionWeeks == null || draft.successionWeeks === 0 ? null : clamp(draft.successionWeeks, 1, 12, 3);
  const lifeCycle =
    sowMethod === "tuber" ? "tuber" : sowMethod === "bulb" ? "bulb" : sowMethod === "corm" ? "corm" : sowMethod === "crown" || sowMethod === "division" ? "perennial" : "annual";
  const flower = defineFlower({
    slug: draft.slug?.trim() || ownSlug(name),
    commonName: name,
    latinName: "Added on this farm",
    lifeCycle,
    hardyClass: sowMethod === "direct" || lifeCycle === "perennial" ? "hardy" : lifeCycle === "tuber" || lifeCycle === "corm" ? "tender" : "half_hardy",
    usdaMin: 4,
    usdaMax: 10,
    rhs: "H3",
    climate: "mild",
    sowMethod,
    indoorWeeksBeforeFrost: indoor,
    transplantWeeksAfterFrost: transplant,
    directSowWeeksAfterFrost: direct,
    daysFromPlantToBloom: days,
    bloomWeeks: bloom,
    spacingCm: spacing,
    rowSpacingCm: rows,
    heightCm: 60,
    sun: "full",
    soil: "Ordinary garden soil",
    successionWeeks: succession,
    defaultSuccessions: clamp(draft.successions, 1, 8, 1),
    harvestStage: "When the first flowers open",
    vaseLifeDaysMin: 5,
    vaseLifeDaysMax: 7,
    pestsDiseases: "Watch for slugs and aphids.",
    overwintering: lifeCycle === "annual" ? "Compost it at the end of the season." : "Leave it in the bed if the winter is kind.",
    varieties: draft.variety?.trim() || "Garden mix",
    notes: draft.notes?.trim() || "Added by you. The dates are a starting point — change them if you know this plant.",
    colour: "#c45b86",
    roles: ["filler"],
    bloomSeasons: ["summer"],
    userCreated: true,
  });
  return { flower };
}

function ownSlug(name: string): string {
  const stem = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const tail = Math.random().toString(36).slice(2, 6);
  return `own-${stem || "flower"}-${tail}`;
}

function clamp(value: number | null | undefined, min: number, max: number, fallback: number): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function optionalWeeks(value: number | null | undefined, fallback: number | null): number | null {
  if (value == null || value === ("" as unknown)) return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(20, Math.max(-8, Math.round(number)));
}
