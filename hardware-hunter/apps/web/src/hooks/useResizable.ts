import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

type Axis = "x" | "y";

interface UseResizableOptions {
  axis: Axis;
  initial: number;
  min: number;
  max: number;
  storageKey: string;
}

interface UseResizableResult {
  size: number;
  resizing: boolean;
  resizeHandleProps: {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
    tabIndex: number;
  };
  reset: () => void;
}

export function useResizable({ axis, initial, min, max, storageKey }: UseResizableOptions): UseResizableResult {
  const [size, setSize] = useState(() => readSize(storageKey, initial, min, max));
  const [resizing, setResizing] = useState(false);
  const drag = useRef<{ origin: number; size: number } | null>(null);

  useEffect(() => {
    localStorage.setItem(storageKey, String(size));
  }, [size, storageKey]);

  useEffect(() => {
    if (!resizing) return;

    const onPointerMove = (event: PointerEvent): void => {
      if (!drag.current) return;
      const current = axis === "x" ? event.clientX : event.clientY;
      setSize(clamp(drag.current.size + current - drag.current.origin, min, max));
    };
    const onPointerUp = (): void => {
      drag.current = null;
      setResizing(false);
      document.body.style.removeProperty("cursor");
      document.body.style.removeProperty("user-select");
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp, { once: true });
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [axis, max, min, resizing]);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>): void => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = {
        origin: axis === "x" ? event.clientX : event.clientY,
        size,
      };
      document.body.style.cursor = axis === "x" ? "col-resize" : "row-resize";
      document.body.style.userSelect = "none";
      setResizing(true);
    },
    [axis, size],
  );

  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>): void => {
      const decrease = axis === "x" ? event.key === "ArrowLeft" : event.key === "ArrowUp";
      const increase = axis === "x" ? event.key === "ArrowRight" : event.key === "ArrowDown";
      if (!decrease && !increase && event.key !== "Home") return;
      event.preventDefault();
      setSize((current) => event.key === "Home" ? initial : clamp(current + (increase ? 16 : -16), min, max));
    },
    [axis, initial, max, min],
  );

  return {
    size,
    resizing,
    resizeHandleProps: { onPointerDown, onKeyDown, tabIndex: 0 },
    reset: () => setSize(initial),
  };
}

function readSize(key: string, fallback: number, min: number, max: number): number {
  const stored = Number(localStorage.getItem(key));
  return Number.isFinite(stored) && stored > 0 ? clamp(stored, min, max) : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
