"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { clearMyPlantingsAction } from "@/lib/actions";

export function ClearPlantings() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function clear() {
    setBusy(true);
    setMessage(null);
    const result = await clearMyPlantingsAction();
    setBusy(false);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setConfirming(false);
    setMessage(result.removed === 0 ? "There were no plantings to clear." : `Cleared ${result.removed} plantings. Beds and settings are still here.`);
    router.refresh();
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4" data-testid="clear-plantings">
      <h2 className="font-medium">Plantings</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Clear every flower planting and every vegetable planting on your account. Beds, blocks, settings, and the catalogue stay.
      </p>
      {confirming ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="text-sm">Delete all of your plantings? This cannot be undone.</p>
          <button
            type="button"
            data-testid="confirm-clear-plantings"
            disabled={busy}
            className="h-11 rounded-full bg-[#8C3B2A] px-4 text-sm text-white disabled:opacity-60"
            onClick={() => void clear()}
          >
            {busy ? "Clearing…" : "Yes, clear them"}
          </button>
          <button type="button" className="h-11 rounded-full border border-border px-4 text-sm" disabled={busy} onClick={() => setConfirming(false)}>
            Keep them
          </button>
        </div>
      ) : (
        <button
          type="button"
          data-testid="clear-plantings-button"
          className="mt-3 h-11 rounded-full border border-border px-4 text-sm hover:bg-secondary"
          onClick={() => setConfirming(true)}
        >
          Clear all my plantings
        </button>
      )}
      {message ? <p className="mt-3 text-sm">{message}</p> : null}
    </section>
  );
}
