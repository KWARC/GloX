import {
  DEFAULT_RIGHT_PERCENT,
  PANEL_SPLIT_STORAGE_KEY,
  parseSplitPercent,
  percentFromPointer,
  SPLIT_DRAG_THRESHOLD,
} from "@/lib/modulePanelSplit";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The right panel's share of the workspace, persisted browser-wide. Read after mount so the server
 * markup stays stable, and written on every change.
 */
export function usePanelSplit() {
  const [rightPercent, setRightPercent] = useState(DEFAULT_RIGHT_PERCENT);

  useEffect(() => {
    setRightPercent(parseSplitPercent(window.localStorage.getItem(PANEL_SPLIT_STORAGE_KEY)));
  }, []);

  const commit = useCallback((percent: number) => {
    setRightPercent(percent);
    window.localStorage.setItem(PANEL_SPLIT_STORAGE_KEY, String(percent));
  }, []);

  return {
    rightPercent,
    setRightPercent: commit,
    reset: () => commit(DEFAULT_RIGHT_PERCENT),
  };
}

type SplitterProps = {
  /** The split container, measured on drag. */
  containerRef: React.RefObject<HTMLDivElement | null>;
  onResize: (rightPercent: number) => void;
  /** Double click restores the default split. */
  onReset: () => void;
  /** Current split, announced to assistive tech. */
  rightPercent: number;
};

/**
 * A draggable divider between the two panels. Pointer capture keeps the drag alive outside the
 * divider, and a threshold distinguishes a drag from a plain click.
 */
export function PanelSplitter({ containerRef, onResize, onReset, rightPercent }: SplitterProps) {
  const [dragging, setDragging] = useState(false);
  /** `moved` is per gesture: a drag must not swallow the next double-click. */
  const startRef = useRef<{ x: number; moved: boolean }>({ x: 0, moved: false });

  const applyPointer = useCallback(
    (clientX: number) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      onResize(
        percentFromPointer({
          containerLeft: rect.left,
          containerWidth: rect.width,
          pointerX: clientX,
        }),
      );
    },
    [containerRef, onResize],
  );

  useEffect(() => {
    if (!dragging) return;
    function handleMove(event: PointerEvent) {
      if (Math.abs(event.clientX - startRef.current.x) > SPLIT_DRAG_THRESHOLD) {
        startRef.current.moved = true;
      }
      applyPointer(event.clientX);
    }
    function handleUp() {
      setDragging(false);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      // Clear the gesture so the next double-click is not treated as the tail of this drag.
      startRef.current = { x: 0, moved: false };
    }    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
  }, [dragging, applyPointer]);

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize the panels"
      aria-valuenow={Math.round(rightPercent)}
      aria-valuemin={20}
      aria-valuemax={75}
      tabIndex={0}
      data-testid="panel-splitter"
      title="Drag to resize · double-click to reset"
      onPointerDown={(event) => {
        event.preventDefault();
        startRef.current = { x: event.clientX, moved: false };
        setDragging(true);
        document.body.style.cursor = "col-resize";
        document.body.style.userSelect = "none";
      }}
      onDoubleClick={() => {
        if (startRef.current.moved) return;
        onReset();
      }}
      onKeyDown={(event) => {
        // Arrow keys nudge the split, so it is adjustable without a pointer.
        const step = event.shiftKey ? 10 : 2;
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          onResize(Math.min(75, rightPercent + step));
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          onResize(Math.max(20, rightPercent - step));
        } else if (event.key === "Home") {
          event.preventDefault();
          onReset();
        }
      }}
      style={{
        flexShrink: 0,
        alignSelf: "stretch",
        width: 6,
        marginInline: -3,
        cursor: "col-resize",
        position: "relative",
        zIndex: 2,
        touchAction: "none",
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          width: 2,
          height: "100%",
          borderRadius: 1,
          transition: "background 120ms ease",
          background: dragging
            ? "var(--mantine-color-blue-5)"
            : "var(--mantine-color-gray-3)",
        }}
      />
    </div>
  );
}
