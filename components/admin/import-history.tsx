"use client";

import { useState } from "react";
import { importSproutHistoryAction } from "@/app/veg/actions";

export function ImportHistory() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMessage(null);
    const result = await importSproutHistoryAction();
    setBusy(false);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setMessage(`Added ${result.data.beds} beds and ${result.data.plantings} plantings. ${result.data.skipped} were already there.`);
  }

  return (
    <section className="mt-10 rounded-2xl border border-border bg-card p-4" data-testid="import-sprout">
      <h2 className="font-heading text-2xl">2026 plantings</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Import 2026 plantings from Sprout Logic onto your own garden. Block 10 is skipped. Running it again adds nothing new, and plantings you added yourself stay put.
      </p>
      <button
        type="button"
        data-testid="import-sprout-button"
        disabled={busy}
        className="mt-3 h-11 rounded-full bg-primary px-4 text-sm text-primary-foreground disabled:opacity-60"
        onClick={() => void run()}
      >
        {busy ? "Importing…" : "Import 2026 plantings from Sprout Logic"}
      </button>
      {message ? <p className="mt-3 text-sm">{message}</p> : null}
    </section>
  );
}
