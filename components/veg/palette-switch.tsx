"use client";

import { createContext, useContext, useLayoutEffect, useState } from "react";
import { PALETTE_STORAGE_KEY, PALETTES, normalizePalette, type PaletteId } from "@/lib/veg/palette";
import { cn } from "@/lib/veg/utils";

const PaletteContext = createContext<{
  palette: PaletteId;
  choose: (palette: PaletteId) => void;
} | null>(null);

function readSavedPalette(): PaletteId {
  try {
    return normalizePalette(localStorage.getItem(PALETTE_STORAGE_KEY));
  } catch {
    return "spruce";
  }
}

export function PaletteFrame({ children }: { children: React.ReactNode }) {
  const [palette, setPalette] = useState<PaletteId>("spruce");
  useLayoutEffect(() => {
    // Saved in the browser. Applied before paint so the page is not stuck on the default.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPalette(readSavedPalette());
  }, []);
  function choose(next: PaletteId) {
    setPalette(next);
    try {
      localStorage.setItem(PALETTE_STORAGE_KEY, next);
    } catch {
      // The colour still changes for this visit.
    }
  }
  return (
    <PaletteContext.Provider value={{ palette, choose }}>
      <div data-palette={palette} className="min-h-full text-foreground">
        {children}
      </div>
    </PaletteContext.Provider>
  );
}

export function PaletteSwitch() {
  const paletteState = useContext(PaletteContext);
  const palette = paletteState?.palette ?? "spruce";

  return (
    <div className="grid gap-1.5" data-testid="palette-switch">
      <p className="px-1 text-[11px] font-medium tracking-[0.14em] text-sidebar-foreground/80 uppercase">Palette</p>
      <div className="grid grid-cols-2 gap-1">
        {PALETTES.map((option) => {
          const active = palette === option.id;
          return (
            <button
              key={option.id}
              type="button"
              data-testid={`palette-${option.id}`}
              aria-pressed={active}
              onClick={() => paletteState?.choose(option.id)}
              className={cn(
                "rounded-md px-1 py-1.5 text-[11px] leading-none",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
