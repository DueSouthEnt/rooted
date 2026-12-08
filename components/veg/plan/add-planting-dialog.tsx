"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { clearPlantingBedsAction, deletePlantingAction, saveQuickPlantingAction, saveUserVarietyAction } from "@/app/veg/actions";
import { RepeatFields, TaskTypeSelect, emptyRepeat, type RepeatDraft } from "@/components/veg/tasks/task-fields";
import { controlClass, Field } from "@/components/veg/field";
import { Button } from "@/components/veg/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/veg/ui/dialog";
import { Input } from "@/components/veg/ui/input";
import { Textarea } from "@/components/veg/ui/textarea";
import { displayOfMetres, metresFromDisplay } from "@/lib/veg/bed-length";
import { addDaysISO, asCalendarDate, diffDays, formatMedium } from "@/lib/veg/dates";
import { pickDate } from "@/components/date-field";
import { plantingFrostWarnings } from "@/lib/veg/frost";
import type { FrostContext } from "@/lib/veg/queries";
import { cropMatchesQuery, plantingTitle, ukCropName } from "@/lib/veg/crop-names";
import { adviceForPlacement, type AdvicePlanting, type BedRef, type CompanionRule } from "@/lib/veg/advice";
import { AdviceList } from "@/components/veg/plan/advice-list";
import { composePlantingDates, datesAfterTransplantChange, nurserySpellNote, plantCountPhrase, type HarvestWindowUnit } from "@/lib/veg/planting-form";
import { taskTitleWithCrop } from "@/lib/veg/planning";
import { repeatIntervalDays } from "@/lib/veg/repeat";
import type { PlantingMethod } from "@/lib/veg/types";
import type { CropView, PlantingView, TaskView } from "@/lib/veg/views";

type TaskRow = { title: string; dueDate: string; taskType: string } & RepeatDraft;

function extraTaskRows(tasks: TaskView[], plantingId: string | undefined): TaskRow[] {
  if (!plantingId) return [];
  const groups = new Map<string, TaskView>();
  for (const task of tasks) {
    if (task.plantingId !== plantingId || task.taskKey) continue;
    const key = `${task.title}|${task.taskType}|${task.repeatEveryDays ?? ""}|${task.repeatUntil ?? ""}`;
    const existing = groups.get(key);
    if (!existing || task.dueDate < existing.dueDate) groups.set(key, task);
  }
  return [...groups.values()].map((task) => {
    const weeks = task.repeatEveryDays != null && task.repeatEveryDays % 7 === 0;
    return {
      title: task.title,
      dueDate: task.dueDate,
      taskType: task.taskType,
      repeat: Boolean(task.repeatEveryDays),
      every: task.repeatEveryDays ? (weeks ? task.repeatEveryDays / 7 : task.repeatEveryDays) : 1,
      unit: weeks ? "weeks" : "days",
      until: task.repeatUntil ?? "",
    };
  });
}

export function AddPlantingDialog({
  open,
  onOpenChange,
  crops,
  season,
  today,
  frost,
  defaultBedLengthM,
  editing = null,
  tasks = [],
  rules = [],
  spans = [],
  bedRefs = [],
  rotationYears = 3,
  displayUnit: displayUnitProp = "m",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  crops: CropView[];
  season: number;
  today: string;
  frost: FrostContext | null;
  defaultBedLengthM: number;
  editing?: PlantingView | null;
  tasks?: TaskView[];
  rules?: CompanionRule[];
  spans?: AdvicePlanting[];
  bedRefs?: BedRef[];
  rotationYears?: number;
  displayUnit?: "m" | "ft";
}) {
  const router = useRouter();
  const [query, setQuery] = useState(editing ? plantingTitle(editing.cropName, editing.cultivar) : "");
  const [cropId, setCropId] = useState<string | null>(editing?.cropId ?? null);
  const [creating, setCreating] = useState(false);
  const [custom, setCustom] = useState({
    cropName: "",
    varietyName: "",
    supplier: "",
    daysToMaturity: 60,
    daysInNursery: 28,
    harvestWindowDays: 21,
    rowsPerBed: 3,
    spacingCm: 15,
    plantingMethod: "direct_seeded" as PlantingMethod,
  });
  const savedField = asCalendarDate(editing?.fieldPlantingDate) ?? asCalendarDate(today) ?? today;
  const savedSow = asCalendarDate(editing?.nurseryStartDate);
  const savedNurseryDays =
    savedSow != null ? Math.max(0, diffDays(savedField, savedSow)) : (editing?.daysInNursery ?? 28);
  const [method, setMethod] = useState<PlantingMethod>(editing?.plantingMethod ?? "direct_seeded");
  const [nurserySow, setNurserySow] = useState(savedSow ?? savedField);
  const [daysInNursery, setDaysInNursery] = useState(savedNurseryDays);
  const [fieldDate, setFieldDate] = useState(savedField);
  const [manualSow, setManualSow] = useState(false);
  const [manualField, setManualField] = useState<string | null>(editing ? savedField : null);
  const [daysToMaturity, setDaysToMaturity] = useState(editing?.daysToMaturity ?? 60);
  const [manualFirst, setManualFirst] = useState<string | null>(asCalendarDate(editing?.firstHarvestDate));
  const [windowAmount, setWindowAmount] = useState(Math.max(1, Math.round((editing?.harvestWindowDays ?? 21) / 7)));
  const [windowUnit, setWindowUnit] = useState<HarvestWindowUnit>("weeks");
  const [manualLast, setManualLast] = useState<string | null>(asCalendarDate(editing?.lastHarvestDate));
  const [bedCount, setBedCount] = useState(editing?.bedsNeeded ?? 1);
  const [successionCount, setSuccessionCount] = useState(editing?.successionCount ?? 1);
  const [lengthM, setLengthM] = useState(editing?.bedLengthM && editing.bedLengthM > 0 ? editing.bedLengthM : defaultBedLengthM);
  const [displayUnit] = useState<"m" | "ft">(displayUnitProp);
  const [rows, setRows] = useState(editing?.rowsPerBed ?? 3);
  const [spacingCm, setSpacingCm] = useState(editing?.inRowSpacingCm ?? 15);
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [harvestAmount, setHarvestAmount] = useState(editing && editing.predictedYield > 0 ? String(editing.predictedYield) : "");
  const [revenue, setRevenue] = useState(editing?.expectedRevenue != null ? String(editing.expectedRevenue) : "");
  const [taskRows, setTaskRows] = useState<TaskRow[]>(() => extraTaskRows(tasks, editing?.id));
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [customTypes, setCustomTypes] = useState<{ id: string; name: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [extra, setExtra] = useState<CropView | null>(null);
  const [busy, setBusy] = useState(false);

  const varieties = extra ? [extra, ...crops.filter((crop) => crop.id !== extra.id)] : crops;
  const selected = varieties.find((crop) => crop.id === cropId) ?? null;
  const matches = varieties
    .filter((crop) => {
      return cropMatchesQuery(crop.name, `${crop.cultivar} ${crop.category}`, query);
    })
    .slice(0, 8);

  const dates = useMemo(() => {
    try {
      return composePlantingDates({
        method,
        nurserySowDate: nurserySow,
        daysInNursery,
        fieldDate,
        daysToMaturity,
        harvestWindow: windowAmount,
        harvestWindowUnit: windowUnit,
        manualFieldDate: manualField,
        manualFirstHarvest: manualFirst,
        manualLastHarvest: manualLast,
      });
    } catch {
      return null;
    }
  }, [method, nurserySow, daysInNursery, fieldDate, daysToMaturity, windowAmount, windowUnit, manualField, manualFirst, manualLast]);

  const plantPhrase = plantCountPhrase([lengthM], rows, spacingCm, lengthM);
  const spellNote =
    method === "transplanted" && dates ? nurserySpellNote(dates.nurseryStartDate, dates.fieldPlantingDate) : null;
  const warnings =
    dates && selected
      ? plantingFrostWarnings({
          tolerance: selected.frostTolerance,
          fieldPlantingDate: dates.fieldPlantingDate,
          lastHarvestDate: dates.lastHarvestDate,
          lastSpringFrost: frost?.lastSpringFrost ?? null,
          firstAutumnFrost: frost?.firstAutumnFrost ?? null,
        }).warnings
      : [];

  function choose(crop: CropView) {
    setCropId(crop.id);
    setCreating(false);
    setMethod(crop.plantingMethod);
    setDaysToMaturity(crop.daysToMaturity);
    setDaysInNursery(crop.daysInNursery > 0 ? crop.daysInNursery : 28);
    setWindowAmount(Math.max(1, Math.round((crop.harvestWindowDays || 21) / 7)));
    setWindowUnit("weeks");
    setRows(crop.rowsPerBed);
    setSpacingCm(Math.round(crop.inRowSpacingIn * 2.54));
    setManualField(null);
    setManualFirst(null);
    setManualLast(null);
    setQuery(`${ukCropName(crop.name)} ${crop.cultivar}`);
  }

  async function createVariety() {
    setBusy(true);
    setError(null);
    const result = await saveUserVarietyAction(custom);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const made: CropView = {
      id: result.data.id,
      name: custom.cropName.trim(),
      cultivar: custom.varietyName.trim(),
      category: "Other",
      plantingMethod: custom.plantingMethod,
      daysToMaturity: custom.daysToMaturity,
      daysInNursery: custom.daysInNursery,
      harvestWindowDays: custom.harvestWindowDays,
      rowsPerBed: custom.rowsPerBed,
      inRowSpacingIn: custom.spacingCm / 2.54,
      yieldPer100BedFeet: 0,
      yieldUnit: "bunches",
      color: "#8C3B2A",
      notes: "",
      family: null,
      frostTolerance: null,
      minSoilTempC: null,
      supplier: custom.supplier || null,
      sourceName: "Added on this farm",
      sourceUrl: null,
      betweenRowCm: null,
      germinationTempMin: null,
      germinationTempMax: null,
      germinationDaysMin: null,
      germinationDaysMax: null,
      sowIndoorsStart: null,
      sowIndoorsEnd: null,
      sowOutdoorsStart: null,
      sowOutdoorsEnd: null,
      transplantStart: null,
      transplantEnd: null,
      hardinessNotes: null,
      yieldIsEstimate: true,
      dtmIsTypical: false,
      userCreated: true,
      rotationFamily: "Other or perennial",
    };
    setExtra(made);
    choose(made);
    router.refresh();
  }

  async function save() {
    if (!selected || !dates) {
      setError("Choose a variety first.");
      return;
    }
    setBusy(true);
    setError(null);
    let result;
    try {
      result = await saveQuickPlantingAction({
      seasonYear: season,
      cropId: selected.id,
      method,
      nurserySowDate: method === "transplanted" ? (dates.nurseryStartDate ?? nurserySow) : nurserySow,
      daysInNursery: method === "transplanted" ? daysInNursery : 0,
      fieldDate: dates.fieldPlantingDate,
      daysToMaturity,
      harvestWindow: windowAmount,
      harvestWindowUnit: windowUnit,
      manualFieldDate: dates.fieldPlantingDate,
      manualFirstHarvest: dates.firstHarvestDate,
      manualLastHarvest: dates.lastHarvestDate,
      bedCount,
      bedLengthM: lengthM,
      rowsPerBed: rows,
      spacingCm,
      expectedHarvest: harvestAmount.trim() ? Number(harvestAmount) : null,
      expectedRevenue: revenue.trim() ? Number(revenue) : null,
      notes,
      successionCount: editing ? 1 : successionCount,
      customTasks: taskRows.map((task) => ({
        title: taskTitleWithCrop(task.title, selected.name, selected.cultivar),
        dueDate: task.dueDate,
        taskType: task.taskType,
        repeatEveryDays: task.repeat ? repeatIntervalDays(task.every, task.unit) : null,
        repeatUntil: task.repeat ? task.until || dates.lastHarvestDate : null,
      })),
      id: editing?.id,
    });
    } catch {
      setBusy(false);
      setError("The planting was not saved. Check the dates and try again.");
      return;
    }
    setBusy(false);
    if (!result?.ok) {
      setError(result?.error ?? "The planting was not saved.");
      return;
    }
    onOpenChange(false);
    router.refresh();
  }

  async function unassign() {
    if (!editing) return;
    setBusy(true);
    setError(null);
    const result = await clearPlantingBedsAction(editing.id);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  async function remove() {
    if (!editing) return;
    setBusy(true);
    setError(null);
    const result = await deletePlantingAction(editing.id);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onOpenChange(false);
    router.refresh();
  }

  const bedNames = (editing?.beds ?? []).map((bed) => bed.label);
  const editNotices =
    editing && dates && selected
      ? adviceForPlacement({
          planting: {
            id: editing.id,
            cropName: selected.name,
            cultivar: selected.cultivar,
            rotationFamily: selected.rotationFamily,
            seasonYear: season,
            start: dates.fieldPlantingDate,
            end: dates.lastHarvestDate,
            bedIds: editing.beds.map((bed) => bed.id),
          },
          bedIds: editing.beds.map((bed) => bed.id),
          others: spans.filter((item) => item.id !== editing.id),
          beds: bedRefs,
          rules,
          rotationYears,
        })
      : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card" data-testid="add-planting-dialog">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit planting" : "Add a planting"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Change the dates or the variety. Beds it already sits on stay put if the new dates still fit."
              : `It goes on the ${season} plan without a bed. Place it from the year plan or the farm map.`}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 px-4 pb-4">
          <Field label="Variety">
            <Input
              data-testid="variety-search"
              value={query}
              placeholder="Search beetroot, tomato, garlic…"
              onChange={(event) => {
                setQuery(event.target.value);
                setCropId(null);
              }}
            />
          </Field>
          {query.trim() && !selected ? (
            <ul data-testid="variety-results" className="grid gap-1 rounded-lg border bg-card p-1">
              {matches.map((crop) => (
                <li key={crop.id}>
                  <button type="button" className="w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted" onClick={() => choose(crop)}>
                    {ukCropName(crop.name)} · {crop.cultivar}
                    <span className="block text-xs text-muted-foreground">{crop.category}</span>
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  data-testid="create-variety"
                  className="w-full rounded-md px-2 py-1.5 text-left text-sm text-primary hover:bg-muted"
                  onClick={() => setCreating(true)}
                >
                  Create your own variety
                </button>
              </li>
            </ul>
          ) : null}
          {creating ? (
            <div data-testid="custom-variety-form" className="grid gap-3 rounded-xl bg-muted/50 p-3">
              <p className="font-display text-lg leading-none">Your variety</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Crop">
                  <Input data-testid="custom-crop" value={custom.cropName} onChange={(event) => setCustom({ ...custom, cropName: event.target.value })} placeholder="Beetroot" />
                </Field>
                <Field label="Variety name">
                  <Input data-testid="custom-variety" value={custom.varietyName} onChange={(event) => setCustom({ ...custom, varietyName: event.target.value })} placeholder="Boltardy" />
                </Field>
                <Field label="Days to maturity">
                  <Input type="number" value={custom.daysToMaturity} onChange={(event) => setCustom({ ...custom, daysToMaturity: Number(event.target.value) })} />
                </Field>
                <Field label="Harvest window (days)">
                  <Input type="number" value={custom.harvestWindowDays} onChange={(event) => setCustom({ ...custom, harvestWindowDays: Number(event.target.value) })} />
                </Field>
                <Field label={displayUnit === "ft" ? "In-row spacing (in)" : "In-row spacing (cm)"}>
                  <Input
                    type="number"
                    value={displayUnit === "ft" ? Math.round((custom.spacingCm / 2.54) * 10) / 10 : custom.spacingCm}
                    onChange={(event) => setCustom({ ...custom, spacingCm: displayUnit === "ft" ? Number(event.target.value) * 2.54 : Number(event.target.value) })}
                  />
                </Field>
              </div>
              <Button type="button" data-testid="save-variety" disabled={busy} onClick={() => void createVariety()}>
                Save variety
              </Button>
            </div>
          ) : null}
          {selected ? (
            <Field label="Cultivar">
              <select
                data-testid="variety-select"
                className={controlClass}
                value={selected.id}
                onChange={(event) => {
                  if (event.target.value === "new") {
                    setCreating(true);
                    setCustom({ ...custom, cropName: ukCropName(selected.name) });
                    return;
                  }
                  const crop = varieties.find((item) => item.id === event.target.value);
                  if (crop) choose(crop);
                }}
              >
                {varieties
                  .filter((crop) => ukCropName(crop.name) === ukCropName(selected.name))
                  .map((crop) => (
                    <option key={crop.id} value={crop.id}>
                      {crop.cultivar}
                    </option>
                  ))}
                <option value="new">Add your own variety</option>
              </select>
            </Field>
          ) : null}
          {selected ? <p className="text-sm">Using {plantingTitle(selected.name, selected.cultivar)}</p> : null}

          <div className="flex gap-2">
            <Button type="button" data-testid="method-direct" variant={method === "direct_seeded" ? "default" : "outline"} onClick={() => { setMethod("direct_seeded"); setFieldDate(dates?.fieldPlantingDate ?? fieldDate); setManualField(null); }}>
              Direct seed
            </Button>
            <Button
              type="button"
              data-testid="method-nursery"
              variant={method === "transplanted" ? "default" : "outline"}
              onClick={() => {
                const entered = manualField ?? fieldDate;
                setNurserySow((current) => (current === today || current === savedField ? entered : current));
                setManualField(null);
                setMethod("transplanted");
              }}
            >
              Nursery
            </Button>
          </div>

          {method === "transplanted" ? (
            <div data-testid="nursery-fields" className="grid gap-3 sm:grid-cols-2">
              <Field label="Sow date (in nursery)" hint="The day the seed goes into trays or modules.">
                <Input
                  data-testid="nursery-sow"
                  type="date"
                  value={nurserySow}
                  onChange={(event) => {
                    const value = asCalendarDate(event.currentTarget.value);
                    if (!value) return;
                    setNurserySow(value);
                    setManualSow(true);
                    setManualField(null);
                    const input = event.currentTarget;
                    window.setTimeout(() => input.blur(), 0);
                  }}
                />
              </Field>
              <Field label="Weeks in the nursery" hint="The transplant date is this many weeks after sowing. You can still change that date.">
                <Input
                  data-testid="nursery-weeks"
                  type="number"
                  min={1}
                  value={Math.max(1, Math.round(daysInNursery / 7))}
                  onChange={(event) => {
                    setDaysInNursery(Math.max(1, Number(event.target.value) || 1) * 7);
                    setManualField(null);
                  }}
                />
              </Field>
              {spellNote ? (
                <p data-testid="nursery-spell-warning" className="text-sm text-muted-foreground sm:col-span-2">
                  {spellNote}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={method === "transplanted" ? "Transplant date" : "Sow date (in the field)"}
              hint={method === "transplanted" ? "Worked out from the sow date plus the weeks in the nursery. Change it and the sow date moves with it, unless you typed the sow date yourself." : "The day the seed goes into the bed."}
            >
              <Input
                key={`field-${manualField ?? dates?.fieldPlantingDate ?? fieldDate}`}
                data-testid="field-date"
                type="date"
                value={dates?.fieldPlantingDate ?? fieldDate}
                onChange={(event) =>
                  pickDate(event, (value) => {
                    setFieldDate(value);
                    if (method !== "transplanted") {
                      setManualField(value);
                      return;
                    }
                    const next = datesAfterTransplantChange({
                      transplantDate: value,
                      nurserySowDate: nurserySow,
                      daysInNursery,
                      manualSow,
                    });
                    setNurserySow(next.nurserySowDate);
                    setManualField(next.manualFieldDate);
                  })
                }
              />
            </Field>
            <Field label={method === "transplanted" ? "Days to maturity from transplant" : "Days to maturity"}>
              <Input type="number" value={daysToMaturity} onChange={(event) => { setDaysToMaturity(Number(event.target.value)); setManualFirst(null); }} />
            </Field>
            <Field label="First harvest" hint={dates ? `Worked out as ${formatMedium(dates.computedFirstHarvest)}` : undefined}>
              <Input key={`first-${manualFirst ?? dates?.firstHarvestDate ?? ""}`} data-testid="first-harvest" type="date" value={dates?.firstHarvestDate ?? ""} onChange={(event) => pickDate(event, setManualFirst)} />
            </Field>
            <Field label="Harvest window" hint="How many weeks you keep picking. The next succession is ready as this one ends.">
              <div className="flex flex-wrap items-center gap-2" data-testid="harvest-weeks">
                {[1, 2, 3].map((weeks) => (
                  <Button
                    key={weeks}
                    type="button"
                    variant={windowUnit === "weeks" && windowAmount === weeks ? "default" : "outline"}
                    onClick={() => {
                      setWindowUnit("weeks");
                      setWindowAmount(weeks);
                      setManualLast(null);
                    }}
                  >
                    {weeks} {weeks === 1 ? "week" : "weeks"}
                  </Button>
                ))}
                <Input
                  data-testid="harvest-week-count"
                  type="number"
                  min={1}
                  className="w-20"
                  aria-label="Harvest window in weeks"
                  value={windowAmount}
                  onChange={(event) => {
                    setWindowUnit("weeks");
                    setWindowAmount(Math.max(1, Number(event.target.value) || 1));
                    setManualLast(null);
                  }}
                />
              </div>
            </Field>
            <Field label="End of harvest">
              <Input key={`last-${manualLast ?? dates?.lastHarvestDate ?? ""}`} data-testid="last-harvest" type="date" value={dates?.lastHarvestDate ?? ""} onChange={(event) => pickDate(event, setManualLast)} />
            </Field>
          </div>
          {warnings.length > 0 ? (
            <ul data-testid="frost-warning" className="grid gap-1 rounded-lg bg-warning px-3 py-2 text-sm text-warning-foreground">
              {warnings.map((warning) => <li key={warning.code}>{warning.message}</li>)}
            </ul>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={displayUnit === "ft" ? "Bed length (ft)" : "Bed length (m)"} hint="How much of the bed this planting uses. It can be shorter than the bed.">
              <Input
                data-testid="planting-length"
                type="number"
                min={0.4}
                step={0.1}
                value={Math.round(displayOfMetres(lengthM, displayUnit) * 10) / 10}
                onChange={(event) => setLengthM(metresFromDisplay(Number(event.target.value), displayUnit))}
              />
            </Field>
            <Field label="Number of beds">
              <Input data-testid="bed-count" type="number" min={1} value={bedCount} onChange={(event) => setBedCount(Number(event.target.value))} />
            </Field>
            <Field
              label="Successions"
              hint={editing ? "Saving updates this planting. Add another planting for a further succession." : "Each one is ready to harvest as the previous harvest ends."}
            >
              <Input
                data-testid="succession-count"
                type="number"
                min={1}
                max={24}
                value={successionCount}
                disabled={Boolean(editing)}
                onChange={(event) => setSuccessionCount(Math.max(1, Math.min(24, Number(event.target.value) || 1)))}
              />
            </Field>
            <Field label="Rows per bed">
              <Input type="number" min={1} value={rows} onChange={(event) => setRows(Number(event.target.value))} />
            </Field>
            <Field label={displayUnit === "ft" ? "In-row spacing (in)" : "In-row spacing (cm)"}>
              <Input
                type="number"
                step="0.5"
                value={displayUnit === "ft" ? Math.round((spacingCm / 2.54) * 10) / 10 : spacingCm}
                onChange={(event) => setSpacingCm(displayUnit === "ft" ? Number(event.target.value) * 2.54 : Number(event.target.value))}
              />
            </Field>
          </div>
          <p className="text-base" data-testid="plant-count">{plantPhrase}</p>
          {editing ? (
            <p className="text-sm text-muted-foreground" data-testid="planting-beds">
              {bedNames.length ? `On ${bedNames.join(", ")}.` : "Not on a bed yet."}
              <AdviceList notices={editNotices} />
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Expected harvest (optional)">
              <Input value={harvestAmount} onChange={(event) => setHarvestAmount(event.target.value)} placeholder="Leave blank" />
            </Field>
            <Field label="Expected revenue £ (optional)">
              <Input value={revenue} onChange={(event) => setRevenue(event.target.value)} placeholder="Leave blank" />
            </Field>
          </div>

          <div className="grid gap-2">
            <p className="text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">Tasks</p>
            <ul className="text-sm text-muted-foreground">
              {method === "transplanted" ? <li>Sow in the nursery, pot on if it is in for three weeks or more, harden off, then transplant.</li> : <li>Direct sow on the field date. Flame weeding, if you want it, goes on before the seedlings emerge.</li>}
              <li>Start the harvest on {dates ? formatMedium(dates.firstHarvestDate) : "the first pick"}.</li>
            </ul>
            {taskRows.map((task, index) => (
              <div key={index} className="grid gap-2 rounded-xl border p-3">
                <div className="flex gap-2">
                  <Input value={task.title} placeholder="Task" onChange={(event) => setTaskRows(taskRows.map((row, rowIndex) => rowIndex === index ? { ...row, title: event.target.value } : row))} />
                  <Input type="date" value={task.dueDate} onChange={(event) => pickDate(event, (value) => setTaskRows(taskRows.map((row, rowIndex) => rowIndex === index ? { ...row, dueDate: value } : row)))} />
                  <Button type="button" variant="outline" size="icon" aria-label="Remove task" onClick={() => setTaskRows(taskRows.filter((_, rowIndex) => rowIndex !== index))}>
                    <Trash2 />
                  </Button>
                </div>
                <TaskTypeSelect
                  value={task.taskType}
                  custom={customTypes}
                  onChange={(taskType) => setTaskRows(taskRows.map((row, rowIndex) => rowIndex === index ? { ...row, taskType } : row))}
                  onCreated={(type) => setCustomTypes((current) => current.some((item) => item.id === type.id) ? current : [...current, type])}
                />
                <RepeatFields
                  value={task}
                  untilHint="Repeats run until this date, or until the end of harvest if you leave it on that day."
                  onChange={(next) => setTaskRows(taskRows.map((row, rowIndex) => rowIndex === index ? { ...row, ...next } : row))}
                />
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setTaskRows([...taskRows, { title: taskTitleWithCrop("Prepare the bed", selected?.name ?? "", selected?.cultivar ?? ""), dueDate: dates ? addDaysISO(dates.fieldPlantingDate, -7) : today, taskType: "prep_bed", ...emptyRepeat(dates?.lastHarvestDate ?? "") }])}
              >
                <Plus /> Bed prep
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setTaskRows([...taskRows, { title: taskTitleWithCrop("Weed", selected?.name ?? "", selected?.cultivar ?? ""), dueDate: dates ? addDaysISO(dates.fieldPlantingDate, 14) : today, taskType: "weeding", ...emptyRepeat(dates?.lastHarvestDate ?? "") }])}
              >
                <Plus /> Weeding
              </Button>
              {method === "direct_seeded" ? (
                <Button
                  type="button"
                  variant="outline"
                  data-testid="add-flame-weeding"
                  onClick={() => setTaskRows([...taskRows, { title: "Flame weed before emergence", dueDate: dates ? addDaysISO(dates.fieldPlantingDate, -2) : today, taskType: "weeding", ...emptyRepeat(dates?.lastHarvestDate ?? "") }])}
                >
                  <Plus /> Flame weeding
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                onClick={() => setTaskRows([...taskRows, { title: "", dueDate: dates ? addDaysISO(dates.fieldPlantingDate, 7) : today, taskType: "weeding", ...emptyRepeat(dates?.lastHarvestDate ?? "") }])}
              >
                <Plus /> Add a task
              </Button>
            </div>
          </div>
          <Field label="Notes">
            <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
          </Field>
          {error ? <p role="alert" className="text-sm font-medium text-destructive">{error}</p> : null}
          <Button type="button" data-testid="save-planting" disabled={busy} onClick={() => void save()}>
            Save planting
          </Button>
          {editing ? (
            <div className="flex flex-wrap items-center gap-2 border-t pt-4">
              {bedNames.length > 0 ? (
                <Button type="button" variant="outline" data-testid="unassign-planting" disabled={busy} onClick={() => void unassign()}>
                  Unassign from bed
                </Button>
              ) : null}
              {confirmRemove ? (
                <div data-testid="remove-planting-confirm" className="flex flex-wrap items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2">
                  <p className="text-sm text-destructive">Delete this planting and its tasks?</p>
                  <Button type="button" variant="destructive" className="bg-[#8C3B2A] text-white hover:bg-[#6e2c1f]" data-testid="confirm-remove-planting" disabled={busy} onClick={() => void remove()}>
                    Delete planting
                  </Button>
                  <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirmRemove(false)}>
                    Keep it
                  </Button>
                </div>
              ) : (
                <Button type="button" variant="destructive" className="bg-[#8C3B2A] text-white hover:bg-[#6e2c1f]" data-testid="remove-planting" disabled={busy} onClick={() => setConfirmRemove(true)}>
                  Delete planting
                </Button>
              )}
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
