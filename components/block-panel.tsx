"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteBedBlock, duplicateBedBlock, updateBedBlock } from "@/lib/actions";
import { MAX_BEDS_IN_BLOCK, packedSpanM } from "@/lib/blocks";
import { formatSquareMetres } from "@/lib/geo";
import { lengthMToDisplay, lengthUnitLabel, widthCmToDisplay, widthDisplayToCm, widthUnitLabel, type Units } from "@/lib/units";
import type { BlockRecord } from "@/lib/records";

export function BlockPanel({
  farmId,
  block,
  units,
  onRotatePreview,
  onRotateCommit,
}: {
  farmId: string;
  block: BlockRecord;
  units: Units;
  onRotatePreview?: (degrees: number) => void;
  onRotateCommit?: (degrees: number) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [angle, setAngle] = useState(block.rotation_deg);
  const angleRef = useRef(block.rotation_deg);
  useEffect(() => {
    angleRef.current = block.rotation_deg;
    setAngle(block.rotation_deg);
  }, [block.rotation_deg]);
  const span = packedSpanM(block.bed_count, block.bed_width_cm / 100, block.path_width_cm / 100);
  const area = block.bed_length_m * span;

  async function patch(change: Parameters<typeof updateBedBlock>[2]) {
    setBusy(true);
    const result = await updateBedBlock(farmId, block.id, change);
    setBusy(false);
    if (result && "error" in result && result.error) {
      setNote(result.error);
      return;
    }
    setNote("");
    router.refresh();
  }

  return (
    <aside className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <p className="text-xs tracking-[0.14em] text-muted-foreground uppercase">{block.area_name}</p>
      <label className="block text-sm">
        Block name
        <input
          defaultValue={block.name}
          key={block.name}
          onBlur={(event) => {
            const name = event.target.value.trim();
            if (name && name !== block.name) void patch({ name });
          }}
          className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3"
        />
      </label>
      <p className="font-heading text-3xl">{formatSquareMetres(area)}</p>
      <p className="text-sm text-muted-foreground">
        {lengthMToDisplay(block.bed_length_m, units)} {lengthUnitLabel(units)} long · {lengthMToDisplay(span, units)} {lengthUnitLabel(units)} across · {block.bed_count} beds
      </p>
      <Stepper
        label="Bed width"
        value={widthCmToDisplay(block.bed_width_cm, units)}
        unit={widthUnitLabel(units)}
        onMinus={() =>
          void patch({
            bedWidthCm: Math.max(20, widthDisplayToCm(widthCmToDisplay(block.bed_width_cm, units) - (units === "imperial" ? 1 : 5), units)),
          })
        }
        onPlus={() =>
          void patch({
            bedWidthCm: Math.min(400, widthDisplayToCm(widthCmToDisplay(block.bed_width_cm, units) + (units === "imperial" ? 1 : 5), units)),
          })
        }
        disabled={busy}
      />
      <Stepper
        label="Path width"
        value={widthCmToDisplay(block.path_width_cm, units)}
        unit={widthUnitLabel(units)}
        onMinus={() =>
          void patch({
            pathWidthCm: Math.max(0, widthDisplayToCm(widthCmToDisplay(block.path_width_cm, units) - (units === "imperial" ? 1 : 5), units)),
          })
        }
        onPlus={() =>
          void patch({
            pathWidthCm: Math.min(300, widthDisplayToCm(widthCmToDisplay(block.path_width_cm, units) + (units === "imperial" ? 1 : 5), units)),
          })
        }
        disabled={busy}
      />
      <Stepper
        label="Number of beds"
        value={block.bed_count}
        unit=""
        onMinus={() => void patch({ count: Math.max(1, block.bed_count - 1) })}
        onPlus={() => void patch({ count: Math.min(MAX_BEDS_IN_BLOCK, block.bed_count + 1) })}
        plusDisabled={busy || block.bed_count >= MAX_BEDS_IN_BLOCK}
        disabled={busy}
      />
      <label className="block text-sm">
        Rotation, clockwise from north: {Math.round(angle)}°
        <input
          type="range"
          min={0}
          max={180}
          value={angle}
          disabled={busy}
          onChange={(event) => {
            const degrees = Number(event.target.value);
            angleRef.current = degrees;
            setAngle(degrees);
            onRotatePreview?.(degrees);
          }}
          onPointerUp={() => {
            const degrees = angleRef.current;
            if (Math.round(degrees) === Math.round(block.rotation_deg)) return;
            if (onRotateCommit) onRotateCommit(degrees);
            else void patch({ rotationDeg: degrees });
          }}
          className="mt-2 w-full accent-[var(--primary)]"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          className="h-11 rounded-full border border-border px-4 text-sm"
          onClick={() => {
            setBusy(true);
            void duplicateBedBlock(farmId, block.id).then(() => {
              setBusy(false);
              router.refresh();
            });
          }}
        >
          Duplicate
        </button>
        <button
          type="button"
          disabled={busy}
          className="h-11 rounded-full border border-destructive/40 px-4 text-sm text-destructive"
          onClick={() => {
            setBusy(true);
            void deleteBedBlock(farmId, block.id).then(() => router.refresh());
          }}
        >
          Delete block
        </button>
      </div>
      {note ? <p className="text-sm text-destructive">{note}</p> : null}
      <p className="text-xs text-muted-foreground">Each stripe is its own bed. Plantings stay on the beds you keep when the block reflows.</p>
    </aside>
  );
}

function Stepper({
  label,
  value,
  unit,
  onMinus,
  onPlus,
  disabled,
  plusDisabled = false,
}: {
  label: string;
  value: number;
  unit: string;
  onMinus: () => void;
  onPlus: () => void;
  disabled: boolean;
  plusDisabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span>
        {label}
        <strong className="ml-2">
          {value}
          {unit ? ` ${unit}` : ""}
        </strong>
      </span>
      <span className="flex gap-1">
        <button type="button" disabled={disabled} onClick={onMinus} className="size-9 rounded-full border border-border" aria-label={`Fewer ${label}`}>
          −
        </button>
        <button type="button" disabled={disabled || plusDisabled} onClick={onPlus} className="size-9 rounded-full border border-border" aria-label={`More ${label}`}>
          +
        </button>
      </span>
    </div>
  );
}
