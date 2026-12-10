"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { deleteOwnFlower, saveOwnFlower } from "@/lib/actions";
import type { Flower, SowMethod } from "@/lib/flower";
import type { OwnFlowerDraft } from "@/lib/own-flower";

const fieldClass = "mt-1 h-11 w-full rounded-lg border border-input bg-background px-3";

export function OwnFlowerDialog({
  open,
  farmId,
  flower,
  onOpenChange,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  farmId: string;
  flower?: Flower | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (flower: Flower) => void;
  onDeleted?: (slug: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto bg-card sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{flower ? `Edit ${flower.commonName}` : "Add your own flower"}</DialogTitle>
          <DialogDescription>Only the name is required. The other figures are a starting point you can change.</DialogDescription>
        </DialogHeader>
        {open ? (
          <OwnFlowerFields
            key={flower?.slug ?? "new"}
            farmId={farmId}
            flower={flower ?? null}
            onSaved={onSaved}
            onDeleted={onDeleted}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function OwnFlowerFields({
  farmId,
  flower,
  onSaved,
  onDeleted,
}: {
  farmId: string;
  flower: Flower | null;
  onSaved: (flower: Flower) => void;
  onDeleted?: (slug: string) => void;
}) {
  const [name, setName] = useState(flower?.commonName ?? "");
  const [variety, setVariety] = useState(flower?.varieties && flower.varieties !== "Garden mix" ? flower.varieties : "");
  const [sowMethod, setSowMethod] = useState<SowMethod>(flower?.sowMethod ?? "either");
  const [indoorWeeks, setIndoorWeeks] = useState(String(flower?.indoorWeeksBeforeFrost ?? 6));
  const [transplantWeeks, setTransplantWeeks] = useState(String(flower?.transplantWeeksAfterFrost ?? 0));
  const [directWeeks, setDirectWeeks] = useState(String(flower?.directSowWeeksAfterFrost ?? 0));
  const [days, setDays] = useState(String(flower?.daysFromPlantToBloom ?? 70));
  const [bloomWeeks, setBloomWeeks] = useState(String(flower?.bloomWeeks ?? 8));
  const [spacing, setSpacing] = useState(String(flower?.spacingCm ?? 25));
  const [rowSpacing, setRowSpacing] = useState(String(flower?.rowSpacingCm ?? 30));
  const [successionWeeks, setSuccessionWeeks] = useState(flower?.successionWeeks ? String(flower.successionWeeks) : "");
  const [successions, setSuccessions] = useState(String(flower?.defaultSuccessions ?? 1));
  const [notes, setNotes] = useState(flower?.notes ?? "");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function save() {
    const draft: OwnFlowerDraft = {
      name,
      variety,
      sowMethod,
      indoorWeeksBeforeFrost: numberOrNull(indoorWeeks),
      transplantWeeksAfterFrost: numberOrNull(transplantWeeks),
      directSowWeeksAfterFrost: numberOrNull(directWeeks),
      daysToFlower: numberOrNull(days),
      bloomWeeks: numberOrNull(bloomWeeks),
      spacingCm: numberOrNull(spacing),
      rowSpacingCm: numberOrNull(rowSpacing),
      successionWeeks: numberOrNull(successionWeeks),
      successions: numberOrNull(successions),
      notes,
      slug: flower?.slug,
    };
    const result = await saveOwnFlower(farmId, draft);
    if ("error" in result && result.error) {
      setError(result.error);
      return;
    }
    if ("flower" in result && result.flower) onSaved(result.flower);
  }

  async function remove() {
    if (!flower) return;
    const result = await deleteOwnFlower(farmId, flower.slug);
    if ("error" in result && result.error) {
      setError(result.error);
      return;
    }
    onDeleted?.(flower.slug);
  }

  return (
    <div className="grid gap-3 px-4 pb-4">
      <label className="text-sm">
        Name
        <input value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} placeholder="Sweet sultan" />
      </label>
      <label className="text-sm">
        Variety
        <input value={variety} onChange={(event) => setVariety(event.target.value)} className={fieldClass} placeholder="Optional" />
      </label>
      <label className="text-sm">
        Sowing method
        <select value={sowMethod} onChange={(event) => setSowMethod(event.target.value as SowMethod)} className={fieldClass}>
          <option value="either">Under cover or straight into the bed</option>
          <option value="indoor">Under cover, then plant out</option>
          <option value="direct">Sow straight into the bed</option>
          <option value="tuber">Tuber</option>
          <option value="bulb">Bulb</option>
          <option value="corm">Corm</option>
          <option value="crown">Crown or perennial</option>
          <option value="division">Division</option>
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <NumberField label="Weeks under cover before the last frost" value={indoorWeeks} onChange={setIndoorWeeks} />
        <NumberField label="Weeks after the last frost to plant out" value={transplantWeeks} onChange={setTransplantWeeks} />
        <NumberField label="Weeks after the last frost to sow direct" value={directWeeks} onChange={setDirectWeeks} />
        <NumberField label="Days from planting to flower" value={days} onChange={setDays} />
        <NumberField label="Weeks in flower" value={bloomWeeks} onChange={setBloomWeeks} />
        <NumberField label="Spacing in the row (cm)" value={spacing} onChange={setSpacing} />
        <NumberField label="Spacing between rows (cm)" value={rowSpacing} onChange={setRowSpacing} />
        <NumberField label="Weeks between successions" value={successionWeeks} onChange={setSuccessionWeeks} />
        <NumberField label="Sowings" value={successions} onChange={setSuccessions} />
      </div>
      <label className="text-sm">
        Notes
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2" />
      </label>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <button type="button" className="h-11 rounded-full bg-primary px-4 text-sm text-primary-foreground" onClick={() => void save()}>
        {flower ? "Save changes" : "Add flower"}
      </button>
      {flower && onDeleted ? (
        confirmDelete ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="h-9 rounded-full bg-destructive px-3 text-sm text-white" onClick={() => void remove()}>
              Delete {flower.commonName}
            </button>
            <button type="button" className="h-9 rounded-full border border-border px-3 text-sm" onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className="h-11 rounded-full bg-destructive/10 px-4 text-sm text-destructive" onClick={() => setConfirmDelete(true)}>
            Delete this flower
          </button>
        )
      ) : null}
    </div>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="text-sm">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} inputMode="decimal" className={fieldClass} />
    </label>
  );
}

function numberOrNull(value: string): number | null {
  if (!value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
