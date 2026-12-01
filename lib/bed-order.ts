/** 1A, 1B, 2A, 9A, 10A, 11A. Numbers count, then the letters. */
export function compareBedLabels(a: string, b: string): number {
  return a.localeCompare(b, "en-GB", { numeric: true, sensitivity: "base" });
}

export function sortByBedLabel<T>(items: readonly T[], label: (item: T) => string): T[] {
  return [...items].sort((left, right) => compareBedLabels(label(left), label(right)));
}
