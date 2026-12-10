import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { flowers as bundledFlowers } from "@/data/flowers";
import type { Flower } from "@/lib/flower";
import { missingOwnFlowerTable } from "@/lib/own-flower";
import { planningWindow, type Hemisphere, type Summer } from "@/lib/climate";
import type { RhsRating } from "@/lib/hardiness";
import { isRhsRating } from "@/lib/hardiness";
import type { BedRectangle, FarmBoundary, LngLat } from "@/lib/geo";
import type { SitePlan } from "@/lib/tasks";
import { createClient } from "@/lib/supabase/server";
import { normalizeSections, type Section } from "@/lib/sections";

export interface FarmRecord {
  id: string;
  user_id: string;
  name: string;
  season_year: number;
  place_name: string | null;
  postal_code: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  hemisphere: Hemisphere | null;
  frost_free: boolean;
  occasional_frost: boolean;
  last_spring_month: number | null;
  last_spring_day: number | null;
  first_autumn_month: number | null;
  first_autumn_day: number | null;
  season_length_days: number | null;
  usda_zone: string | null;
  rhs_rating: string | null;
  summer: Summer | null;
  winter_min_c: number | null;
  tropical: boolean;
  frost_source: string | null;
  frost_note: string | null;
  plan_top: "north" | "east" | "south" | "west";
  boundary: FarmBoundary | null;
}

export interface CropRecord {
  id: string;
  flower_slug: string;
  status: "planting" | "established";
  successions: number;
}

export interface BedRecord {
  id: string;
  name: string;
  length_cm: number;
  width_cm: number;
  bed_kind: "annual" | "perennial" | "bulb";
  position_x: number;
  position_y: number;
  geometry: BedRectangle | null;
  block_id: string | null;
  block_index: number | null;
}

export interface BlockRecord {
  id: string;
  farm_id: string;
  area_name: string;
  name: string;
  bed_length_m: number;
  bed_width_cm: number;
  path_width_cm: number;
  bed_count: number;
  rotation_deg: number;
  origin: LngLat;
  along_sign: number;
  across_sign: number;
  season_year: number | null;
}

export interface BedPlantRecord {
  id: string;
  bed_id: string;
  flower_slug: string;
}

export interface PlantingRecord {
  id: string;
  farm_id: string;
  flower_slug: string;
  variety: string;
  method: string;
  nursery_start: string | null;
  field_date: string;
  bloom_start: string;
  bloom_end: string;
  lift_date: string | null;
  first_bloom_year: number;
  spans_years: boolean;
  bed_id: string | null;
  season_year: number;
  beds_needed?: number;
  days_to_maturity?: number | null;
  days_in_nursery?: number | null;
  bloom_weeks?: number | null;
  spacing_cm?: number | null;
  bed_length_m?: number | null;
  notes?: string | null;
  succession_group?: string | null;
  succession_index?: number | null;
  planting_beds?: { bed_id: string }[] | null;
}

export interface TaskRecord {
  id: string;
  task_key: string;
  flower_slug: string | null;
  title: string;
  detail: string | null;
  due_date: string;
  category: string;
  completed_at: string | null;
  season_year: number;
}

/** One Supabase client for this request, shared by the layout and the page. */
export const getSupabase = cache(async () => createClient());

/** Checked once per request, even when the layout and the page both ask. */
export const getSessionUser = cache(async () => {
  const supabase = await getSupabase();
  const { data, error } = await supabase.auth.getUser();
  return { supabase, user: data.user ?? null, error };
});

export async function requireUser() {
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

export const loadProfile = cache(async function loadProfile() {
  const { supabase, user } = await requireUser();
  const full = await supabase
    .from("profiles")
    .select("display_name, units, enabled_sections, approved, is_admin")
    .eq("id", user.id)
    .maybeSingle();
  const data = full.error
    ? (await supabase.from("profiles").select("display_name, units, enabled_sections").eq("id", user.id).maybeSingle()).data
    : full.data;
  const enabledSections = normalizeSections(data?.enabled_sections);
  const approved = full.error ? true : full.data?.approved === true;
  const isAdmin = full.error ? false : full.data?.is_admin === true;
  return {
    supabase,
    user,
    displayName: data?.display_name || user.email?.split("@")[0] || "there",
    units: data?.units === "imperial" ? "imperial" : "metric",
    enabledSections: (enabledSections.length ? enabledSections : ["flowers"]) as Section[],
    approved,
    isAdmin,
  } as const;
});

type FlowerCatalogue = { flowers: Flower[]; source: "bundled" | "database" };

/** The catalogue is the same for every account, so a warm server keeps it for ten minutes. */
const FLOWER_CATALOGUE_MS = 10 * 60 * 1000;
let flowerCatalogue: { at: number; value: FlowerCatalogue } | null = null;

export async function loadFlowers(supabase: Awaited<ReturnType<typeof createClient>>): Promise<FlowerCatalogue> {
  if (flowerCatalogue && Date.now() - flowerCatalogue.at < FLOWER_CATALOGUE_MS) return flowerCatalogue.value;
  const { data, error } = await supabase.from("flowers").select("data");
  if (error || !data?.length) {
    return { flowers: bundledFlowers, source: "bundled" as const };
  }
  const parsed = data
    .map((row) => row.data as Flower)
    .filter((flower) => flower && typeof flower.slug === "string");
  if (parsed.length < 50) return { flowers: bundledFlowers, source: "bundled" as const };
  const value: FlowerCatalogue = {
    flowers: parsed.sort((a, b) => a.commonName.localeCompare(b.commonName, "en-GB")),
    source: "database" as const,
  };
  flowerCatalogue = { at: Date.now(), value };
  return value;
}

/** Grower-added flowers. If the table has not been created yet, the catalogue still loads. */
export async function loadOwnFlowers(
  supabase: Awaited<ReturnType<typeof createClient>>,
  farmId: string,
): Promise<{ flowers: Flower[]; ready: boolean }> {
  const { data, error } = await supabase.from("farm_flowers").select("slug, data").eq("farm_id", farmId);
  if (error) {
    if (missingOwnFlowerTable(error)) return { flowers: [], ready: false };
    return { flowers: [], ready: true };
  }
  const flowers: Flower[] = [];
  for (const row of data ?? []) {
    const flower = row.data as Flower | null;
    if (!flower || typeof flower.slug !== "string") continue;
    flowers.push({ ...flower, slug: String(row.slug || flower.slug), userCreated: true });
  }
  return { flowers, ready: true };
}

export function farmToSite(farm: FarmRecord): SitePlan | null {
  if (!farm.hemisphere || !farm.season_year) return null;
  const rhs = farm.rhs_rating && isRhsRating(farm.rhs_rating) ? (farm.rhs_rating as RhsRating) : null;
  const summer: Summer = farm.summer ?? "mild";
  const window = planningWindow(
    {
      hemisphere: farm.hemisphere,
      frostFree: farm.frost_free,
      lastSpringMonth: farm.last_spring_month,
      lastSpringDay: farm.last_spring_day,
      firstAutumnMonth: farm.first_autumn_month,
      firstAutumnDay: farm.first_autumn_day,
      seasonLengthDays: farm.season_length_days ?? 365,
    },
    farm.season_year,
  );
  return {
    seasonYear: farm.season_year,
    hemisphere: farm.hemisphere,
    frostFree: farm.frost_free,
    occasionalFrost: farm.occasional_frost,
    anchored: window.anchored,
    lastSpringFrost: window.lastSpringFrost,
    firstAutumnFrost: window.firstAutumnFrost,
    seasonLengthDays: farm.frost_free ? 365 : window.seasonLengthDays,
    usdaZone: farm.usda_zone,
    rhs,
    summer,
    tropical: farm.tropical,
  };
}

export async function loadFarm(farmId: string) {
  const supabase = await getSupabase();
  const [session, farmResult, cropsRes, bedsRes, plantsRes, blocksRes, catalogue, own] = await Promise.all([
    getSessionUser(),
    supabase.from("farms").select("*").eq("id", farmId).maybeSingle(),
    supabase.from("farm_crops").select("id, flower_slug, status, successions").eq("farm_id", farmId),
    supabase.from("beds").select("id, name, length_cm, width_cm, bed_kind, position_x, position_y, geometry, block_id, block_index").eq("farm_id", farmId).order("block_index"),
    supabase.from("bed_plants").select("id, bed_id, flower_slug"),
    supabase.from("bed_blocks").select("id, farm_id, area_name, name, bed_length_m, bed_width_cm, path_width_cm, bed_count, rotation_deg, origin, along_sign, across_sign, season_year").eq("farm_id", farmId).order("name"),
    loadFlowers(supabase),
    loadOwnFlowers(supabase, farmId),
  ]);
  if (!session.user) redirect("/login");
  if (farmResult.error) throw new Error(farmResult.error.message);
  if (!farmResult.data) notFound();
  const farm = farmResult.data as FarmRecord;
  const ownSlugs = new Set(own.flowers.map((flower) => flower.slug));
  const flowers = [...catalogue.flowers.filter((flower) => !ownSlugs.has(flower.slug)), ...own.flowers].sort((a, b) =>
    a.commonName.localeCompare(b.commonName, "en-GB"),
  );
  return {
    supabase,
    user: session.user,
    farm,
    crops: (cropsRes.data ?? []) as CropRecord[],
    beds: (bedsRes.data ?? []) as BedRecord[],
    blocks: (blocksRes.data ?? []) as BlockRecord[],
    plants: (plantsRes.data ?? []) as BedPlantRecord[],
    flowers,
    ownFlowersReady: own.ready,
    catalogueSource: catalogue.source,
    site: farmToSite(farm),
  };
}

/** Plantings for a farm, started on its own so a page can run it beside loadFarm. */
export async function loadPlantingsFor(farmId: string) {
  const supabase = await getSupabase();
  return loadPlantings(supabase, farmId);
}

export async function loadPlantings(supabase: Awaited<ReturnType<typeof createClient>>, farmId: string) {
  const { data, error } = await supabase.from("plantings").select("*, planting_beds(bed_id)").eq("farm_id", farmId).order("field_date");
  if (error) throw new Error(error.message);
  return (data ?? []) as PlantingRecord[];
}

export async function loadTasks(supabase: Awaited<ReturnType<typeof createClient>>, farmId: string, seasonYear: number) {
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("farm_id", farmId)
    .eq("season_year", seasonYear)
    .order("due_date");
  if (error) throw new Error(error.message);
  return (data ?? []) as TaskRecord[];
}
