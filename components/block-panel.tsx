"use client";

import { useRef, useState } from "react";
import { MAX_BEDS_IN_BLOCK, packedSpanM } from "@/lib/blocks";
import { formatSquareMetres } from "@/lib/geo";
import { lengthMToDisplay, lengthUnitLabel, widthCmToDisplay, widthDisplayToCm, widthUnitLabel, type Units } from "@/lib/units";
import type { BlockRecord } from "@/lib/records";

export type BlockPatch = {
  name?: string;
  bedWidthCm?: number;
  pathWidthCm?: number;
  count?: number;
  rotationDeg?: number;
};

export function BlockPanel({
  block,
  units,
  note,
  onPatch,
  onRotatePreview,
  onDuplicate,
  onDelete,
}: {
  block: BlockRecord;
  units: Units;
  note?: string;
  onPatch: (patch: BlockPatch) => void;
  onRotatePreview?: (degrees: number) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return <BlockFields key={block.id} block={block} units={units} note={note} onPatch={onPatch} onRotatePreview={onRotatePreview} onDuplicate={onDuplicate} onDelete={onDelete} />;
}

function BlockFields({
  block,
  units,
  note,
  onPatch,
  onRotatePreview,
  onDuplicate,
  onDelete,
}: {
  block: BlockRecord;
  units: Units;
  note?: string;
  onPatch: (patch: BlockPatch) => void;
  onRotatePreview?: (degrees: number) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(block.name);
  const [angle, setAngle] = useState(block.rotation_deg);
  const angleRef = useRef(block.rotation_deg);
  const span = packedSpanM(block.bed_count, block.bed_width_cm / 100, block.path_width_cm / 100);
  const area = block.bed_length_m * span;
  const step = units === "imperial" ? 1 : 5;

  return (
    <aside className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <p className="text-xs tracking-[0.14em] text-muted-foreground uppercase">{block.area_name}</p>
      <label className="block text-sm">
        Block name
        <input
          value={name}
          onChange={(event) => {
            const next = event.target.value;
            setName(next);
            const trimmed = next.trim();
            if (trimmed) onPatch({ name: trimmed });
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
          onPatch({
            bedWidthCm: Math.max(20, widthDisplayToCm(widthCmToDisplay(block.bed_width_cm, units) - step, units)),
          })
        }
        onPlus={() =>
          onPatch({
            bedWidthCm: Math.min(400, widthDisplayToCm(widthCmToDisplay(block.bed_width_cm, units) + step, units)),
          })
        }
      />
      <Stepper
        label="Path width"
        value={widthCmToDisplay(block.path_width_cm, units)}
        unit={widthUnitLabel(units)}
        onMinus={() =>
          onPatch({
            pathWidthCm: Math.max(0, widthDisplayToCm(widthCmToDisplay(block.path_width_cm, units) - step, units)),
          })
        }
        onPlus={() =>
          onPatch({
            pathWidthCm: Math.min(300, widthDisplayToCm(widthCmToDisplay(block.path_width_cm, units) + step, units)),
          })
        }
      />
      <Stepper
        label="Number of beds"
        value={block.bed_count}
        unit=""
        onMinus={() => onPatch({ count: Math.max(1, block.bed_count - 1) })}
        onPlus={() => onPatch({ count: Math.min(MAX_BEDS_IN_BLOCK, block.bed_count + 1) })}
        plusDisabled={block.bed_count >= MAX_BEDS_IN_BLOCK}
      />
      <label className="block text-sm">
        Rotation, clockwise from north: {Math.round(angle)}°
        <input
          type="range"
          min={0}
          max={180}
          value={angle}
          onChange={(event) => {
            const degrees = Number(event.target.value);
            angleRef.current = degrees;
            setAngle(degrees);
            onRotatePreview?.(degrees);
          }}
          onPointerUp={() => {
            const degrees = angleRef.current;
            if (Math.round(degrees) === Math.round(block.rotation_deg)) return;
            onPatch({ rotationDeg: degrees });
          }}
          className="mt-2 w-full accent-[var(--primary)]"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="h-11 rounded-full border border-border px-4 text-sm" onClick={onDuplicate}>
          Duplicate
        </button>
        <button type="button" className="h-11 rounded-full border border-destructive/40 px-4 text-sm text-destructive" onClick={onDelete}>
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
  plusDisabled = false,
}: {
  label: string;
  value: number;
  unit: string;
  onMinus: () => void;
  onPlus: () => void;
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
        <button type="button" onClick={onMinus} className="size-9 rounded-full border border-border" aria-label={`Fewer ${label}`}>
          −
        </button>
        <button type="button" disabled={plusDisabled} onClick={onPlus} className="size-9 rounded-full border border-border" aria-label={`More ${label}`}>
          +
        </button>
      </span>
    </div>
  );
}
