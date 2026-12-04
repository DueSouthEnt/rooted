export const PALETTES = [
  { id: "sapphire", label: "Sapphire" },
  { id: "sage", label: "Sage" },
  { id: "spruce", label: "Spruce" },
  { id: "earth", label: "Earth" },
] as const;

export type PaletteId = (typeof PALETTES)[number]["id"];

export const PALETTE_STORAGE_KEY = "sprout-palette";

/** Older saved names from the first palette set. */
const LEGACY: Record<string, PaletteId> = {
  meadow: "sapphire",
  hedgerow: "spruce",
  earth: "earth",
  sapphire: "sapphire",
  sage: "sage",
  spruce: "spruce",
};

export function normalizePalette(value: string | null | undefined): PaletteId {
  if (!value) return "spruce";
  return LEGACY[value] ?? "spruce";
}

