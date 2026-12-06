import { VEGETABLES } from "@/lib/veg/seed/vegetables";

export type VarietyDecision = { action: "exclude"; reason: string } | { action: "move"; vegetableId: string } | { action: "keep" };

const EXCLUDE: { pattern: RegExp; reason: string }[] = [
  { pattern: /\bsweet peas?\b|\bflowers?\b/i, reason: "A flower, not an edible pea." },
  { pattern: /\bpeat\b|\bcompost\b|\bsoil extract\b|\bfertilisers?\b|\bfertilizers?\b/i, reason: "Not a seed." },
  { pattern: /\bapples?\b|\bpears?\b/i, reason: "A fruit tree, not a vegetable seed." },
  { pattern: /\bhorseradish\b/i, reason: "A root plant, not a salad radish." },
  { pattern: /\bgreen manure\b|\bfodder radish\b/i, reason: "A green manure, not a salad crop." },
  { pattern: /\bpacks of\b/i, reason: "Plants, not seed." },
];

/** Longer and more specific names win. Whole words only, so Pea does not catch Pearl, Pear or Peat. */
const PHRASES: { pattern: RegExp; vegetableId: string }[] = [
  { pattern: /\bperpetual spinach\b|\berbette\b/i, vegetableId: "veg_chard" },
  { pattern: /\bdaikon\b|\bmooli\b/i, vegetableId: "veg_mooli" },
  { pattern: /\bkoh chang\b/i, vegetableId: "veg_chilli" },
  { pattern: /\bcalabrese\b/i, vegetableId: "veg_calabrese" },
  { pattern: /\bpurple sprouting\b|\bsprouting broccoli\b/i, vegetableId: "veg_sprouting" },
  { pattern: /\bsprouting mustard\b/i, vegetableId: "veg_mustard" },
  { pattern: /\bsprouting radish\b/i, vegetableId: "veg_radish" },
  { pattern: /\bpatisson\b|\bcustard white\b/i, vegetableId: "veg_courgette" },
  { pattern: /\bjack o'? ?lantern\b|\bjack be little\b|\bpumpkins?\b/i, vegetableId: "veg_pumpkin" },
  { pattern: /\bman?ge-?tout\b|\bsugar snaps?\b|\bsnap peas?\b/i, vegetableId: "veg_pea" },
  { pattern: /\bbeans?\s*\(\s*broad\s*\)|\bbroad beans?\b/i, vegetableId: "veg_broad_bean" },
  { pattern: /\bbeans?\s*\(\s*french|\bfrench beans?\b/i, vegetableId: "veg_french_bean" },
  { pattern: /\bbeans?\s*\(\s*runner|\brunner beans?\b/i, vegetableId: "veg_runner" },
  { pattern: /\bspring onions?\b|\bscallions?\b/i, vegetableId: "veg_scallion" },
  { pattern: /\bsweet\s*corns?\b/i, vegetableId: "veg_sweetcorn" },
  { pattern: /\bcorn salad\b|\blamb'?s lettuce\b/i, vegetableId: "veg_corn_salad" },
  { pattern: /\bnew zealand spinach\b/i, vegetableId: "veg_new_zealand_spinach" },
  { pattern: /\bswiss chard\b|\bchards?\b/i, vegetableId: "veg_chard" },
  { pattern: /\bpak choi\b|\bbok choi\b/i, vegetableId: "veg_pakchoi" },
  { pattern: /\bchinese cabbages?\b/i, vegetableId: "veg_chinese_cabbage" },
  { pattern: /\bbrussels sprouts?\b/i, vegetableId: "veg_brussels" },
  { pattern: /\bchilli?e?s?\b/i, vegetableId: "veg_chilli" },
  { pattern: /\bsweet peppers?\b|\bpeppers?\b/i, vegetableId: "veg_pepper" },
];

const BY_WORDS = [...VEGETABLES]
  .map((vegetable) => ({
    id: vegetable.id,
    words: tokens(vegetable.name),
  }))
  .sort((a, b) => b.words.length - a.words.length || b.words.join(" ").length - a.words.join(" ").length);

function tokens(value: string): string[] {
  const normalised = value
    .toLowerCase()
    .replace(/\bbeans\b/g, "bean")
    .replace(/\bpeas\b/g, "pea")
    .replace(/\bonions\b/g, "onion")
    .replace(/\bsprouts\b/g, "sprout")
    .replace(/\bpeppers\b/g, "pepper")
    .replace(/\bcabbages\b/g, "cabbage");
  return normalised.match(/[a-z]+/g) ?? [];
}

const WINTER_SQUASH = /\bbutternut\b|\bhokkaido\b|\bkuri\b|\bdelicata\b|\bacorn\b|\bspaghetti\b|\bturban\b|\bfutsu\b|\bballet\b|\bbuttercup\b|\bmusquee\b|\brouge vif\b|\bwinter\b|\bhungarian blue\b|\bcinnamon girl\b|\bmeteor\b|\bamoro\b|\bleckor\b|\btom fox\b|\btuffy\b|\bfictor\b|\bchioggia\b/i;

function wholeWordVegetable(cultivar: string): string | null {
  const haystack = new Set(tokens(cultivar));
  if (haystack.has("squash")) {
    if (haystack.has("summer") || haystack.has("patisson") || /\bcustard white\b/i.test(cultivar)) return "veg_courgette";
    if (/\bjack o'? ?lantern\b|\bjack be little\b/i.test(cultivar)) return "veg_pumpkin";
    if (WINTER_SQUASH.test(cultivar) || haystack.has("squash")) return "veg_squash";
  }
  for (const phrase of PHRASES) {
    if (phrase.pattern.test(cultivar)) return phrase.vegetableId;
  }
  for (const vegetable of BY_WORDS) {
    if (vegetable.words.length > 0 && vegetable.words.every((word) => haystack.has(word))) return vegetable.id;
  }
  return null;
}

/** Decode names that were saved as HTML, such as D&amp;#8217;Olanda. */
export function decodeCatalogueName(value: string): string {
  return value
    .replaceAll("&amp;#8217;", "\u2019")
    .replaceAll("&amp;#8216;", "\u2018")
    .replaceAll("&#8217;", "\u2019")
    .replaceAll("&#8216;", "\u2018")
    .replaceAll("&amp;", "&");
}

export function classifyVariety(cultivar: string, currentId: string): VarietyDecision {
  const name = decodeCatalogueName(cultivar);
  for (const rule of EXCLUDE) {
    if (rule.pattern.test(name)) return { action: "exclude", reason: rule.reason };
  }
  const match = wholeWordVegetable(name);
  if (match && match !== currentId) return { action: "move", vegetableId: match };
  return { action: "keep" };
}

const SPACING_CM: Record<string, number> = {
  veg_aubergine: 50,
  veg_calabrese: 40,
  veg_courgette: 60,
  veg_squash: 90,
  veg_pumpkin: 100,
};

/** Replace a scraped spacing that is far too tight for the crop. A real spacing is left as it is. */
export function correctedSpacingCm(vegetableId: string, current: number | undefined): number | undefined {
  const target = SPACING_CM[vegetableId];
  if (!target) return current;
  if (current == null || current < target * 0.5) return target;
  return current;
}

export type CatalogueVariety = {
  id: string;
  vegetableId: string;
  cultivar: string;
  inRowSpacingCm?: number;
  sowOutdoorsStart?: number | null;
  sowOutdoorsEnd?: number | null;
  [key: string]: unknown;
};

export function correctVariety<T extends CatalogueVariety>(variety: T): T | null {
  const cultivar = decodeCatalogueName(variety.cultivar);
  const decision = classifyVariety(cultivar, variety.vegetableId);
  if (decision.action === "exclude") return null;
  const vegetableId = decision.action === "move" ? decision.vegetableId : variety.vegetableId;
  const next: T = { ...variety, cultivar, vegetableId };
  const spacing = correctedSpacingCm(vegetableId, next.inRowSpacingCm);
  if (spacing == null) delete next.inRowSpacingCm;
  else next.inRowSpacingCm = spacing;
  if (vegetableId === "veg_aubergine" && next.sowOutdoorsStart === 1 && next.sowOutdoorsEnd === 3) {
    delete next.sowOutdoorsStart;
    delete next.sowOutdoorsEnd;
  }
  return next;
}
