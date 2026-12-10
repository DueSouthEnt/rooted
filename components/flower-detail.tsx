"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { OwnFlowerDialog } from "@/components/own-flower-dialog";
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
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [current, setCurrent] = useState(flower);
  const germ = formatTempRange(current.germTempMinC, current.germTempMaxC, units);
  return (
    <div className="space-y-4">
      <p className="text-sm">
        <Link href={`/flowers/farms/${farmId}/flowers`} className="underline">
          Back to what will grow
        </Link>
      </p>
      <header>
        <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Flower</p>
        <h1 className="font-heading text-4xl">{current.commonName}</h1>
        <p className="text-sm text-muted-foreground italic">{current.userCreated ? "Your flower" : current.latinName}</p>
      </header>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="h-11 rounded-full bg-primary px-4 text-sm text-primary-foreground" onClick={() => setOpen(true)}>
          Add to Plantings
        </button>
        {current.userCreated ? (
          <button type="button" className="h-11 rounded-full border border-border px-4 text-sm" onClick={() => setEditing(true)}>
            Edit
          </button>
        ) : null}
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        <Fact label="Life" value={`${lifeCycleLabel(current.lifeCycle)} · ${hardyLabel(current.hardyClass)} · ${current.rhs}`} />
        <Fact label="Spacing" value={`${formatLength(current.spacingCm, units)} · rows ${formatLength(current.rowSpacingCm, units)}`} />
        <Fact label="Height" value={formatLength(current.heightCm, units)} />
        <Fact label="Vase" value={vaseLifeLabel(current)} />
        <Fact label="Sun" value={current.sun === "full" ? "Full sun" : current.sun === "part" ? "Part shade" : "Shade"} />
        <Fact label="Germination" value={germ ?? "See the notes"} />
      </dl>
      <p className="text-sm text-muted-foreground">Varieties: {current.varieties}</p>
      <p className="text-sm">{current.notes}</p>
      {current.caution ? <p className="text-sm text-destructive">{current.caution}</p> : null}
      <PlantingDialog
        open={open}
        onOpenChange={setOpen}
        farmId={farmId}
        flowers={[current]}
        site={site}
        season={season}
        defaultBedLengthM={defaultBedLengthM}
        initialFlower={current}
      />
      {current.userCreated ? (
        <OwnFlowerDialog
          open={editing}
          farmId={farmId}
          flower={current}
          onOpenChange={setEditing}
          onSaved={(saved) => {
            setCurrent(saved);
            setEditing(false);
          }}
          onDeleted={() => router.push(`/flowers/farms/${farmId}/flowers`)}
        />
      ) : null}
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
