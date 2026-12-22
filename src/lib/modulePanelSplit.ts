/**
 * Left/right split of the module description workspace (S-MOD-39). Pure: no React, no DOM.
 *
 * The right panel's share of the available width is stored as a percentage, so the split survives
 * window resizes and stays meaningful on a different screen. A double click on the divider
 * restores `DEFAULT_RIGHT_PERCENT`.
 */

/** One browser-wide preference, shared by every module description. */
export const PANEL_SPLIT_STORAGE_KEY = "glox:module-description-split";

/** The historical fixed width: 440px of a ~1100px workspace. */
export const DEFAULT_RIGHT_PERCENT = 40;

/** The right panel never collapses below its historical width or grows past most of the page. */
export const MIN_RIGHT_PERCENT = 20;
export const MAX_RIGHT_PERCENT = 75;

/** Dragging fewer pixels than this is a click, not a resize. */
export const SPLIT_DRAG_THRESHOLD = 3;

export function clampRightPercent(percent: number): number {
  if (!Number.isFinite(percent)) return DEFAULT_RIGHT_PERCENT;
  return Math.min(MAX_RIGHT_PERCENT, Math.max(MIN_RIGHT_PERCENT, percent));
}

/** Converts a pointer position into the right panel's percentage of the container. */
export function percentFromPointer(params: {
  containerLeft: number;
  containerWidth: number;
  pointerX: number;
}): number {
  const { containerLeft, containerWidth, pointerX } = params;
  if (containerWidth <= 0) return DEFAULT_RIGHT_PERCENT;
  const rightWidth = containerLeft + containerWidth - pointerX;
  return clampRightPercent((rightWidth / containerWidth) * 100);
}

/** Reads the stored split, falling back to the default for a missing or malformed value. */
export function parseSplitPercent(raw: string | null): number {
  if (!raw) return DEFAULT_RIGHT_PERCENT;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? clampRightPercent(parsed) : DEFAULT_RIGHT_PERCENT;
}

/** Widths in pixels for both panels, given the container's measured width. */
export function splitWidths(
  containerWidth: number,
  rightPercent: number,
): { left: number; right: number } {
  if (containerWidth <= 0) return { left: 0, right: 0 };
  const right = Math.round((clampRightPercent(rightPercent) / 100) * containerWidth);
  return { left: containerWidth - right, right };
}
