/**
 * Flower beds in a block are named block-row, so block 1 row 1 reads as "1-1"
 * and not "11". Vegetable beds (such as "4B") do not use this.
 */
export function flowerBlockBedName(blockName: string, row: number): string {
  const trimmed = blockName.trim();
  const numbered = trimmed.match(/^(?:block\s+)?(\d+)$/i);
  const block = numbered ? numbered[1] : trimmed || "Block";
  return `${block}-${row}`;
}

export function displayFlowerBedName(bed: {
  name: string;
  blockName?: string | null;
  blockIndex?: number | null;
}): string {
  if (bed.blockName && bed.blockIndex) return flowerBlockBedName(bed.blockName, bed.blockIndex);
  return bed.name;
}

export function flowerBedNameMap(
  beds: { id: string; name: string; block_id: string | null; block_index: number | null }[],
  blocks: { id: string; name: string }[],
): Record<string, string> {
  const names = new Map(blocks.map((block) => [block.id, block.name]));
  return Object.fromEntries(
    beds.map((bed) => [
      bed.id,
      displayFlowerBedName({
        name: bed.name,
        blockName: bed.block_id ? names.get(bed.block_id) ?? null : null,
        blockIndex: bed.block_index,
      }),
    ]),
  );
}
