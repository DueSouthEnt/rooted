"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import {
  addBed,
  assignPlantingBeds,
  clearPlantingBeds,
  createCustomTaskType,
  createManualTask,
  createPlantings,
  deleteBed,
  deleteBlock,
  deleteCrop,
  deleteFarmArea,
  deleteManualTask,
  deletePlanting,
  deleteSuccession,
  saveBed,
  saveBlock,
  saveCrop,
  saveFarmArea,
  saveFrostSettings,
  saveMapBlock,
  rescheduleTask,
  updateTask,
  saveQuickPlanting,
  saveUserVariety,
  saveRotationYears,
  saveStandardBedLength,
  shiftPlanting,
  saveRotationFamily,
  saveCompanion,
  deleteCompanion,
  setTaskStatus,
  updatePlanting,
} from "@/lib/veg/mutations";
import { usingFarm } from "@/lib/veg/memory";
import { addDaysISO, diffDays } from "@/lib/veg/dates";
import { composePlantingDates, successionOffsets } from "@/lib/veg/planting-form";
import { importSproutHistory } from "@/lib/veg/sprout-import";
import { loadProfile } from "@/lib/records";

function refresh() {
  revalidatePath("/veg", "layout");
}

export async function setSeasonAction(year: number) {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return;
  const jar = await cookies();
  jar.set("tilth_season", String(year), { path: "/", maxAge: 60 * 60 * 24 * 400 });
  refresh();
}

export async function saveBlockAction(input: unknown) {
  const result = await usingFarm(() => saveBlock(input));
  if (result.ok) refresh();
  return result;
}

export async function saveFarmAreaAction(input: { id?: string; name: string; outline: [number, number][] }) {
  const result = await usingFarm(() => saveFarmArea(input));
  if (result.ok) refresh();
  return result;
}

export async function deleteFarmAreaAction(id: string) {
  const result = await usingFarm(() => deleteFarmArea(id));
  if (result.ok) refresh();
  return result;
}

export async function saveMapBlockAction(input: {
  id?: string;
  farmAreaId: string | null;
  name: string;
  type: "open_field" | "greenhouse" | "high_tunnel";
  unit: "ft" | "m";
  bedLength: number;
  bedWidth: number;
  pathWidth: number;
  centerLat: number;
  centerLng: number;
  rotationDeg: number;
  spanLengthM: number;
  spanWidthM: number;
  bedCount?: number;
}) {
  const result = await usingFarm(() => saveMapBlock(input));
  if (result.ok) {
    const { followVegBlock } = await import("@/lib/shared-beds");
    await followVegBlock(result.data.id);
    refresh();
  }
  return result;
}

export async function deleteBlockAction(id: string) {
  const result = await usingFarm(() => deleteBlock(id));
  if (result.ok) refresh();
  return result;
}

export async function addBedAction(blockId: string) {
  const result = await usingFarm(() => addBed(blockId));
  if (result.ok) refresh();
  return result;
}

export async function saveBedAction(input: unknown) {
  const result = await usingFarm(() => saveBed(input));
  if (result.ok) refresh();
  return result;
}

export async function deleteBedAction(id: string) {
  const result = await usingFarm(() => deleteBed(id));
  if (result.ok) refresh();
  return result;
}

export async function saveCropAction(input: unknown) {
  const result = await usingFarm(() => saveCrop(input));
  if (result.ok) refresh();
  return result;
}

export async function deleteCropAction(id: string) {
  const result = await usingFarm(() => deleteCrop(id));
  if (result.ok) refresh();
  return result;
}

export async function createPlantingsAction(input: unknown) {
  const result = await usingFarm(() => createPlantings(input));
  if (result.ok) refresh();
  return result;
}

export async function updatePlantingAction(input: unknown) {
  const result = await usingFarm(() => updatePlanting(input));
  if (result.ok) refresh();
  return result;
}

export async function deletePlantingAction(id: string) {
  const result = await usingFarm(() => deletePlanting(id));
  if (result.ok) refresh();
  return result;
}

export async function deleteSuccessionAction(groupId: string) {
  const result = await usingFarm(() => deleteSuccession(groupId));
  if (result.ok) refresh();
  return result;
}

export async function createTaskTypeAction(name: string) {
  const result = await usingFarm(() => createCustomTaskType(name));
  if (result.ok) refresh();
  return result;
}

export async function createTaskAction(input: unknown) {
  const result = await usingFarm(() => createManualTask(input));
  if (result.ok) refresh();
  return result;
}

export async function setTaskStatusAction(id: string, status: "open" | "done") {
  const result = await usingFarm(() => setTaskStatus(id, status));
  if (result.ok) refresh();
  return result;
}

export async function saveDisplayUnitAction(unit: "m" | "ft") {
  if (unit !== "m" && unit !== "ft") return;
  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const { data: farms } = await supabase.from("farms").select("id").eq("user_id", auth.user.id).order("created_at").limit(1);
    const farmId = farms?.[0]?.id;
    if (!farmId) return;
    await supabase.from("veg_farm_settings").upsert({ farm_id: farmId, display_unit: unit }, { onConflict: "farm_id" });
    await supabase.from("profiles").update({ units: unit === "ft" ? "imperial" : "metric" }).eq("id", auth.user.id);
  } catch {
    // The lengths stay in metres either way. The browser keeps the preference if this column is not there yet.
  }
}

export async function saveFrostSettingsAction(input: {
  locationLabel: string;
  frostLocationId: string | null;
  latitude: number | null;
  longitude: number | null;
  manualLastSpringFrost: string | null;
  manualFirstAutumnFrost: string | null;
  useManualFrost: boolean;
}) {
  const result = await usingFarm(() => saveFrostSettings(input));
  if (result.ok) refresh();
  return result;
}

export async function saveUserVarietyAction(input: {
  cropName: string;
  varietyName: string;
  supplier: string;
  daysToMaturity: number;
  daysInNursery: number;
  harvestWindowDays: number;
  rowsPerBed: number;
  spacingCm: number;
  plantingMethod: "direct_seeded" | "transplanted";
}) {
  const result = await usingFarm(() => saveUserVariety(input));
  if (result.ok) refresh();
  return result;
}

export async function saveQuickPlantingAction(input: Parameters<typeof saveQuickPlanting>[0] & { successionCount?: number }) {
  const { successionCount: countFromForm, ...rest } = input;
  const count = input.id ? 1 : Math.min(24, Math.max(1, Math.round(countFromForm ?? 1)));
  if (count === 1) {
    const result = await usingFarm(() => saveQuickPlanting(rest));
    if (result.ok) refresh();
    return result;
  }
  let first;
  try {
    first = composePlantingDates(rest);
  } catch {
    return { ok: false as const, error: "Those dates do not work out. Check the numbers." };
  }
  const step = Math.max(1, diffDays(first.lastHarvestDate, first.firstHarvestDate) + 1);
  const offsets = successionOffsets(count, step);
  const groupId = crypto.randomUUID();
  const result = await usingFarm(() => {
    let last: ReturnType<typeof saveQuickPlanting> = { ok: false, error: "No successions were saved." };
    for (let index = 0; index < offsets.length; index += 1) {
      const shift = offsets[index];
      last = saveQuickPlanting({
        ...rest,
        id: undefined,
        fieldDate: addDaysISO(first.fieldPlantingDate, shift),
        nurserySowDate: addDaysISO(first.nurseryStartDate ?? first.fieldPlantingDate, shift),
        manualFieldDate: addDaysISO(first.fieldPlantingDate, shift),
        manualFirstHarvest: addDaysISO(first.firstHarvestDate, shift),
        manualLastHarvest: addDaysISO(first.lastHarvestDate, shift),
        successionGroupId: groupId,
        successionIndex: index + 1,
        successionCount: count,
        notes: [rest.notes.trim(), `Succession ${index + 1} of ${count}`].filter(Boolean).join("\n"),
      });
      if (!last.ok) return last;
    }
    return last;
  });
  if (result.ok) refresh();
  return result;
}

export async function importSproutHistoryAction() {
  const profile = await loadProfile();
  if (!profile.isAdmin) return { ok: false as const, error: "Only an admin can import the 2026 sheet." };
  const result = await usingFarm(() => importSproutHistory());
  if (result.ok) refresh();
  return result;
}

export async function assignPlantingBedsAction(plantingId: string, startBedId: string) {
  const { sharedClashForVegBed } = await import("@/lib/shared-actions");
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const { data: farms } = auth.user
    ? await supabase.from("farms").select("id").eq("user_id", auth.user.id).order("created_at").limit(1)
    : { data: [] };
  const farmId = farms?.[0]?.id as string | undefined;
  const { data: planting } = await supabase
    .from("veg_plantings")
    .select("field_planting_date, last_harvest_date, bed_feet, crop_id")
    .eq("id", plantingId)
    .maybeSingle();
  if (farmId && planting) {
    const message = await sharedClashForVegBed({
      farmId,
      vegBedId: startBedId,
      start: planting.field_planting_date as string,
      end: planting.last_harvest_date as string,
      lengthM: Number(planting.bed_feet) > 0 ? Number(planting.bed_feet) / 3.280839895 : 0,
      label: String(planting.crop_id),
      ignoreId: plantingId,
    });
    if (message) return { ok: false as const, error: message };
  }
  const result = await usingFarm(() => assignPlantingBeds(plantingId, startBedId));
  if (result.ok) refresh();
  return result;
}

export async function clearPlantingBedsAction(plantingId: string) {
  const result = await usingFarm(() => clearPlantingBeds(plantingId));
  if (result.ok) refresh();
  return result;
}

export async function saveRotationYearsAction(years: number) {
  const result = await usingFarm(() => saveRotationYears(years));
  if (result.ok) refresh();
  return result;
}

export async function saveStandardBedLengthAction(metres: number) {
  const result = await usingFarm(() => saveStandardBedLength(metres));
  if (result.ok) refresh();
  return result;
}

export async function shiftPlantingAction(id: string, days: number) {
  const result = await usingFarm(() => shiftPlanting(id, days));
  if (result.ok) refresh();
  return result;
}

export async function saveRotationFamilyAction(cropId: string, family: string) {
  const result = await usingFarm(() => saveRotationFamily(cropId, family));
  if (result.ok) refresh();
  return result;
}

export async function saveCompanionAction(input: { cropName: string; otherName: string; kind: "good" | "bad"; reason: string }) {
  const result = await usingFarm(() => saveCompanion(input));
  if (result.ok) refresh();
  return result;
}

export async function deleteCompanionAction(id: string) {
  const result = await usingFarm(() => deleteCompanion(id));
  if (result.ok) refresh();
  return result;
}

export async function updateTaskAction(id: string, input: unknown) {
  const result = await usingFarm(() => updateTask(id, input));
  if (result.ok) revalidatePath("/veg", "layout");
  return result;
}

export async function rescheduleTaskAction(id: string, dueDate: string) {
  const result = await usingFarm(() => rescheduleTask(id, dueDate));
  if (result.ok) refresh();
  return result;
}

export async function deleteTaskAction(id: string) {
  const result = await usingFarm(() => deleteManualTask(id));
  if (result.ok) refresh();
  return result;
}
