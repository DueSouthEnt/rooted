"use client";

import { useState } from "react";
import Link from "next/link";
import { PlantingDialog } from "@/components/planting-dialog";
import { SowNowCard } from "@/components/sow-now";
import { deletePlanting } from "@/lib/actions";
import { formatDateShort } from "@/lib/dates";
import type { Flower } from "@/lib/flower";
import type { PlantingDates, SowSuggestion } from "@/lib/schedule";
import type { SitePlan } from "@/lib/tasks";

const METHOD: Record<string, string> = {
  indoor: "Under cover, then out",
  direct: "Sow direct",
  tuber: "Tuber",
  bulb: "Bulb",
  corm: "Corm",
  crown: "Crown",
  division: "Division",
};

export function GamePlan({
  farmId,
  plantings,
  suggestions,
  season,
  bedNames,
  flowers,
  site,
  defaultBedLengthM = 15,
}: {
  farmId: string;
  plantings: PlantingDates[];
  suggestions: SowSuggestion[];
  season: number;
  bedNames: Record<string, string>;
  flowers: Flower[];
  site: SitePlan | null;
  defaultBedLengthM?: number;
}) {
  const [note, setNote] = useState("");
  const [gone, setGone] = useState<string[]>([]);
  const [dialog, setDialog] = useState<PlantingDates | null | "new">(null);
  const visible = plantings.filter((planting) => !gone.includes(planting.id));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Plantings · {season}</p>
          <h1 className="font-heading text-4xl">Plantings</h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Add what the week suggests, then place each one on a bed in the year plan. Open a row to change the dates.
          </p>
        </div>
        <button type="button" className="h-11 rounded-full bg-primary px-4 text-sm text-primary-foreground" onClick={() => setDialog("new")} data-testid="open-planting-dialog">
          Add a planting
        </button>
      </div>
      <SowNowCard farmId={farmId} suggestions={suggestions} />
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="text-left text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
            <tr className="border-b">
              <th className="px-3 py-3 font-medium">Flower</th>
              <th className="px-3 py-3 font-medium">Variety</th>
              <th className="px-3 py-3 font-medium">Method</th>
              <th className="px-3 py-3 font-medium">Plant</th>
              <th className="px-3 py-3 font-medium">In flower</th>
              <th className="px-3 py-3 font-medium">Bed</th>
              <th className="px-3 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-muted-foreground">
                  No plantings for {season} yet. The suggestions above are the ones that suit this week.
                </td>
              </tr>
            ) : (
              visible.map((planting) => (
                <tr
                  key={planting.id}
                  className="cursor-pointer border-b last:border-0 hover:bg-secondary/40"
                  onClick={() => setDialog(planting)}
                >
                  <td className="px-3 py-3 font-medium">{planting.flowerName}</td>
                  <td className="px-3 py-3">{planting.variety}</td>
                  <td className="px-3 py-3">{METHOD[planting.method] ?? planting.method}</td>
                  <td className="px-3 py-3">{formatDateShort(planting.fieldDate)}</td>
                  <td className="px-3 py-3">
                    {planting.firstBloomYear > season ? `First bloom ${planting.firstBloomYear}` : `${formatDateShort(planting.bloomStart)} – ${formatDateShort(planting.bloomEnd)}`}
                  </td>
                  <td className="px-3 py-3">
                    {(planting.bedIds && planting.bedIds.length ? planting.bedIds : planting.bedId ? [planting.bedId] : []).length ? (
                      (planting.bedIds && planting.bedIds.length ? planting.bedIds : [planting.bedId as string]).map((id) => bedNames[id] ?? "A bed").join(", ")
                    ) : (
                      <Link href={`/flowers/farms/${farmId}/timeline?group=bed&place=${planting.id}`} className="underline" onClick={(event) => event.stopPropagation()}>
                        Place on a bed
                      </Link>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <button
                      type="button"
                      className="text-sm underline"
                      onClick={(event) => {
                        event.stopPropagation();
                        setGone((current) => [...current, planting.id]);
                        void deletePlanting(farmId, planting.id).then((result) => {
                          if ("error" in result && typeof result.error === "string") {
                            setGone((current) => current.filter((id) => id !== planting.id));
                            setNote(result.error);
                          }
                        });
                      }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {note ? <p className="text-sm">{note}</p> : null}
      <PlantingDialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
        farmId={farmId}
        flowers={flowers}
        site={site}
        season={season}
        defaultBedLengthM={defaultBedLengthM}
        editing={dialog && dialog !== "new" ? dialog : null}
        successionCount={
          dialog && dialog !== "new" && dialog.successionGroup
            ? plantings.filter((item) => item.successionGroup === dialog.successionGroup).length
            : 1
        }
      />
    </div>
  );
}
