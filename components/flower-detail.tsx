"use client";

import { useState } from "react";
import Link from "next/link";
import { PlantingDialog } from "@/components/planting-dialog";
import type { Flower } from "@/lib/flower";
import { hardyLabel, lifeCycleLabel, vaseLifeLabel } from "@/lib/flower";
import type { SitePlan } from "@/lib/tasks";
import { formatLength, formatTempRange, type Units } from "@/lib/units";

export function FlowerDetail({
  farmId,
  flower,
  site,
  season,
  units,
  defaultBedLengthM,
}: {
  farmId: string;
  flower: Flower;
  site: SitePlan | null;
  season: number;
  units: Units;
  defaultBedLengthM: number;
}) {
  const [open, setOpen] = useState(false);
  const germ = formatTempRange(flower.germTempMinC, flower.germTempMaxC, units);
  return (
    <div className="space-y-4">
      <p className="text-sm">
        <Link href={`/flowers/farms/${farmId}/flowers`} className="underline">
          Back to what will grow
        </Link>
      </p>
      <header>
        <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Flower</p>
        <h1 className="font-heading text-4xl">{flower.commonName}</h1>
        <p className="text-sm text-muted-foreground italic">{flower.latinName}</p>
      </header>
      <button type="button" className="h-11 rounded-full bg-primary px-4 text-sm text-primary-foreground" onClick={() => setOpen(true)}>
        Add to Plantings
      </button>
      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        <Fact label="Life" value={`${lifeCycleLabel(flower.lifeCycle)} · ${hardyLabel(flower.hardyClass)} · ${flower.rhs}`} />
        <Fact label="Spacing" value={`${formatLength(flower.spacingCm, units)} · rows ${formatLength(flower.rowSpacingCm, units)}`} />
        <Fact label="Height" value={formatLength(flower.heightCm, units)} />
        <Fact label="Vase" value={vaseLifeLabel(flower)} />
        <Fact label="Sun" value={flower.sun === "full" ? "Full sun" : flower.sun === "part" ? "Part shade" : "Shade"} />
        <Fact label="Germination" value={germ ?? "See the notes"} />
      </dl>
      <p className="text-sm text-muted-foreground">Varieties: {flower.varieties}</p>
      <p className="text-sm">{flower.notes}</p>
      {flower.caution ? <p className="text-sm text-destructive">{flower.caution}</p> : null}
      <PlantingDialog
        open={open}
        onOpenChange={setOpen}
        farmId={farmId}
        flowers={[flower]}
        site={site}
        season={season}
        defaultBedLengthM={defaultBedLengthM}
        initialFlower={flower}
      />
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
