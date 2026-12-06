/** Shared year-plan drag. Availability is worked out once; the pointer only recolours the dates the planting would occupy. */

export type BedFit = "free" | "busy" | "short";

export type DragSpan = { left: number; width: number };

export type YearDrag = {
  fits: Map<string, BedFit>;
  hover: string | null;
  frame: number;
  point: { x: number; y: number } | null;
  lit: HTMLElement | null;
  markedRow: HTMLElement | null;
  span: DragSpan | null;
};

const LIT = ["bed-free", "bed-busy", "bed-short", "bed-hover"] as const;

export function createYearDrag(fits: Map<string, BedFit>, span: DragSpan | null = null): YearDrag {
  return { fits, hover: null, frame: 0, point: null, lit: null, markedRow: null, span };
}

export function clearTextSelection() {
  window.getSelection()?.removeAllRanges();
}

/** Stop the bed names highlighting like a Word document while a bar is moving. */
export function holdText(root: HTMLElement | null, dragging: boolean) {
  root?.classList.toggle("is-dragging", dragging);
  if (dragging) clearTextSelection();
}

export function bedIdAt(x: number, y: number): string | null {
  const stack = document.elementsFromPoint(x, y);
  for (const node of stack) {
    if (!(node instanceof Element)) continue;
    const row = node.closest<HTMLElement>("[data-bed-id]");
    if (row?.dataset.bedId) return row.dataset.bedId;
  }
  return null;
}

function clearPaint(drag: YearDrag) {
  if (drag.lit?.dataset.spanMark === "1") drag.lit.remove();
  else drag.lit?.classList.remove(...LIT);
  drag.lit = null;
  if (drag.markedRow) {
    delete drag.markedRow.dataset.dropFit;
    drag.markedRow = null;
  }
}

function spanClass(fit: BedFit): string {
  if (fit === "free") return "bed-span bed-span-free";
  if (fit === "short") return "bed-span bed-span-short";
  return "bed-span bed-span-busy";
}

export function paintHoveredBed(drag: YearDrag, root: ParentNode | null, bedId: string | null) {
  clearPaint(drag);
  if (!bedId || !root) return;
  const row = root.querySelector<HTMLElement>(`[data-bed-id="${CSS.escape(bedId)}"]`);
  if (!row) return;
  const fit = drag.fits.get(bedId) ?? "busy";
  row.dataset.dropFit = fit;
  drag.markedRow = row;
  const track = row.querySelector<HTMLElement>("[data-bed-track]");
  if (drag.span && track) {
    const mark = document.createElement("div");
    mark.dataset.spanMark = "1";
    mark.dataset.testid = "bed-span-highlight";
    mark.className = spanClass(fit);
    mark.style.left = `${drag.span.left}%`;
    mark.style.width = `${drag.span.width}%`;
    track.appendChild(mark);
    drag.lit = mark;
    return;
  }
  row.classList.add(fit === "free" ? "bed-free" : fit === "short" ? "bed-short" : "bed-busy", "bed-hover");
  drag.lit = row;
}

/** One frame per screen refresh. The fit of every bed is already in `drag.fits`. */
export function moveYearDrag(drag: YearDrag, point: { x: number; y: number }, root: ParentNode | null, after?: (bedId: string | null) => void) {
  drag.point = point;
  if (drag.frame) return;
  drag.frame = requestAnimationFrame(() => {
    drag.frame = 0;
    const at = drag.point;
    if (!at) return;
    const next = bedIdAt(at.x, at.y);
    if (next !== drag.hover) {
      drag.hover = next;
      paintHoveredBed(drag, root, next);
    }
    after?.(next);
  });
}

export function endYearDrag(drag: YearDrag | null, root: ParentNode | null) {
  if (!drag) return;
  if (drag.frame) cancelAnimationFrame(drag.frame);
  drag.frame = 0;
  clearPaint(drag);
  root?.querySelectorAll<HTMLElement>(".bed-preview").forEach((row) => row.classList.remove("bed-preview"));
  clearTextSelection();
}
