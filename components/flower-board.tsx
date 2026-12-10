"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OwnFlowerDialog } from "@/components/own-flower-dialog";
import { PlantingDialog } from "@/components/planting-dialog";
import { saveCrops, setCropStatus } from "@/lib/actions";
import type { Flower } from "@/lib/flower";
import { hardyLabel, lifeCycleLabel, vaseLifeLabel } from "@/lib/flower";
import { fitLabel, scoreFlower, starterMix, starterStory, type Recommendation } from "@/lib/recommend";
import type { CropRecord } from "@/lib/records";
import type { SitePlan } from "@/lib/tasks";
import { formatLength, formatTempRange, type Units } from "@/lib/units";

export function FlowerBoard({
  farmId,
  recommendations,
  crops,
  site,
  placeName,
  units,
  season,
  defaultBedLengthM = 15,
}: {
  farmId: string;
  recommendations: Recommendation[];
  crops: CropRecord[];
  site: SitePlan;
  placeName: string | null;
  units: Units;
  season: number;
  defaultBedLengthM?: number;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "great" | "care" | "risky" | "plan">("all");
  const [planned, setPlanned] = useState(() => new Set(crops.map((crop) => crop.flower_slug)));
  const [statuses, setStatuses] = useState<Record<string, "planting" | "established">>({});
  const [planting, setPlanting] = useState<Flower | null>(null);
  const [note, setNote] = useState("");
  const [ownOpen, setOwnOpen] = useState(false);
  const [editingOwn, setEditingOwn] = useState<Flower | null>(null);
  const [extra, setExtra] = useState<Flower[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [replaced, setReplaced] = useState<Record<string, Flower>>({});
  const selected = planned;
  const mix = useMemo(() => starterMix(recommendations), [recommendations]);
  const listed = useMemo(() => {
    const map = new Map<string, Recommendation>();
    for (const item of recommendations) {
      if (hidden.includes(item.flower.slug)) continue;
      const flower = replaced[item.flower.slug] ?? item.flower;
      map.set(flower.slug, flower === item.flower ? item : scoreFlower(flower, site));
    }
    for (const flower of extra) {
      if (hidden.includes(flower.slug) || map.has(flower.slug)) continue;
      map.set(flower.slug, scoreFlower(replaced[flower.slug] ?? flower, site));
    }
    return [...map.values()].sort((a, b) => b.score - a.score || a.flower.commonName.localeCompare(b.flower.commonName, "en-GB"));
  }, [recommendations, extra, hidden, replaced, site]);

  const visible = listed.filter((item) => {
    const haystack = `${item.flower.commonName} ${item.flower.latinName}`.toLowerCase();
    if (query && !haystack.includes(query.toLowerCase())) return false;
    if (filter === "plan") return selected.has(item.flower.slug);
    if (filter === "great") return item.fit === "great" || item.fit === "good";
    if (filter === "care") return item.fit === "care";
    if (filter === "risky") return item.fit === "risky";
    return true;
  });

  function add(slugs: string[]) {
    const previous = new Set(planned);
    setPlanned((current) => new Set([...current, ...slugs]));
    void saveCrops(farmId, slugs, "add").then((result) => {
      if (result?.error) {
        setPlanned(previous);
        setNote(result.error);
      }
    });
  }

  function remove(slug: string) {
    const previous = new Set(planned);
    setPlanned((current) => {
      const next = new Set(current);
      next.delete(slug);
      return next;
    });
    void saveCrops(farmId, [slug], "remove").then((result) => {
      if (result?.error) {
        setPlanned(previous);
        setNote(result.error);
      }
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-border bg-card p-4">
        <p className="text-xs tracking-[0.14em] text-muted-foreground uppercase">A first season</p>
        <h2 className="font-heading mt-1 text-2xl">Starter mix</h2>
        <p className="mt-2 text-sm leading-relaxed">{starterStory(site, mix, placeName)}</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {mix.map((item) => (
            <li key={item.flower.slug} className="rounded-full bg-secondary px-3 py-1 text-sm">
              {item.flower.commonName}
            </li>
          ))}
        </ul>
        <Button className="mt-4 h-11" disabled={mix.length === 0} onClick={() => add(mix.map((item) => item.flower.slug))}>
          Grow this mix
        </Button>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search flowers" className="h-11" />
        <Button type="button" variant="outline" className="h-11" onClick={() => { setEditingOwn(null); setOwnOpen(true); }}>
          Add your own flower
        </Button>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["all", "All"],
              ["great", "Safe bets"],
              ["care", "Needs a hand"],
              ["risky", "Gambles"],
              ["plan", "Growing this year"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={
                filter === value
                  ? "rounded-full bg-primary px-3 py-1 text-sm text-primary-foreground"
                  : "rounded-full border border-border px-3 py-1 text-sm"
              }
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <ul className="space-y-3">
        {visible.map((item) => (
          <FlowerRow
            key={item.flower.slug}
            item={item}
            units={units}
            onPlan={selected.has(item.flower.slug)}
            onAdd={() => add([item.flower.slug])}
            onRemove={() => remove(item.flower.slug)}
            onPlant={() => setPlanting(item.flower)}
            onEdit={item.flower.userCreated ? () => { setEditingOwn(item.flower); setOwnOpen(true); } : undefined}
            infoHref={`/flowers/farms/${farmId}/flowers/${item.flower.slug}`}
            status={statuses[item.flower.slug] ?? crops.find((crop) => crop.flower_slug === item.flower.slug)?.status}
            onStatus={(status) => {
              const previous = statuses[item.flower.slug] ?? crops.find((crop) => crop.flower_slug === item.flower.slug)?.status ?? "planting";
              setStatuses((current) => ({ ...current, [item.flower.slug]: status }));
              void setCropStatus(farmId, item.flower.slug, status).then((result) => {
                if (result?.error) {
                  setStatuses((current) => ({ ...current, [item.flower.slug]: previous }));
                  setNote(result.error);
                }
              });
            }}
          />
        ))}
      </ul>
      {visible.length === 0 ? <p className="text-sm text-muted-foreground">Nothing matches. Try a plainer word, like cosmos.</p> : null}
      {note ? <p className="text-sm text-destructive">{note}</p> : null}
      <PlantingDialog
        open={planting !== null}
        onOpenChange={(open) => {
          if (!open) setPlanting(null);
        }}
        farmId={farmId}
        flowers={listed.map((item) => item.flower)}
        site={site}
        season={season}
        defaultBedLengthM={defaultBedLengthM}
        initialFlower={planting}
      />
      <OwnFlowerDialog
        open={ownOpen}
        farmId={farmId}
        flower={editingOwn}
        onOpenChange={setOwnOpen}
        onSaved={(flower) => {
          setReplaced((current) => ({ ...current, [flower.slug]: flower }));
          setExtra((current) => (current.some((item) => item.slug === flower.slug) || recommendations.some((item) => item.flower.slug === flower.slug) ? current : [...current, flower]));
          setOwnOpen(false);
        }}
        onDeleted={(slug) => {
          setHidden((current) => [...current, slug]);
          setOwnOpen(false);
        }}
      />
    </div>
  );
}

function FlowerRow({
  item,
  units,
  onPlan,
  status,
  onAdd,
  onRemove,
  onPlant,
  onEdit,
  infoHref,
  onStatus,
}: {
  item: Recommendation;
  units: Units;
  onPlan: boolean;
  status?: "planting" | "established";
  onAdd: () => void;
  onRemove: () => void;
  onPlant: () => void;
  onEdit?: () => void;
  infoHref: string;
  onStatus: (status: "planting" | "established") => void;
}) {
  const flower = item.flower;
  const germ = formatTempRange(flower.germTempMinC, flower.germTempMaxC, units);
  return (
    <li className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="size-3 rounded-full" style={{ background: flower.colour }} />
            <h3 className="font-heading text-xl">
              <Link href={infoHref} className="underline-offset-2 hover:underline">
                {flower.commonName}
              </Link>
            </h3>
          </div>
          <p className="text-sm text-muted-foreground italic">{flower.userCreated ? "Your flower" : flower.latinName}</p>
        </div>
        <Badge variant="secondary">{fitLabel(item.fit)}</Badge>
      </div>
      <p className="mt-2 text-sm leading-relaxed">{item.reasons[0]}</p>
      {item.reasons.slice(1).map((reason) => (
        <p key={reason} className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {reason}
        </p>
      ))}
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        <Fact label="Life" value={`${lifeCycleLabel(flower.lifeCycle)} · ${hardyLabel(flower.hardyClass)} · ${flower.rhs}`} />
        <Fact label="Spacing" value={`${formatLength(flower.spacingCm, units)} · rows ${formatLength(flower.rowSpacingCm, units)}`} />
        <Fact label="Height" value={formatLength(flower.heightCm, units)} />
        <Fact label="Vase" value={vaseLifeLabel(flower)} />
        <Fact label="Sun" value={flower.sun === "full" ? "Full sun" : flower.sun === "part" ? "Part shade" : "Shade"} />
        <Fact label="Germination" value={germ ?? "See the notes"} />
      </dl>
      <p className="mt-2 text-sm text-muted-foreground">Varieties: {flower.varieties}</p>
      <p className="mt-1 text-sm">{flower.notes}</p>
      {flower.caution ? <p className="mt-1 text-sm text-destructive">{flower.caution}</p> : null}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4" checked={onPlan} onChange={(event) => (event.target.checked ? onAdd() : onRemove())} />
          Growing this year
        </label>
        <button type="button" className="h-11 rounded-full bg-primary px-4 text-sm text-primary-foreground" onClick={onPlant}>
          Add to Plantings
        </button>
        {onEdit ? (
          <button type="button" className="h-11 rounded-full border border-border px-4 text-sm" onClick={onEdit}>
            Edit
          </button>
        ) : null}
        {onPlan && (flower.lifeCycle === "perennial" || flower.lifeCycle === "shrub" || flower.lifeCycle === "bulb" || flower.biennialSummerSow) ? (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4"
              checked={status === "established"}
              onChange={(event) => onStatus(event.target.checked ? "established" : "planting")}
            />
            Already in the ground
          </label>
        ) : null}
      </div>
    </li>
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
