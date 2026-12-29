import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";

/** A choice remembered in the browser. Storage may be refused: the page then just forgets. */
export function usePreference<T extends string>(key: string, allowed: readonly T[], fallback: () => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key) as T;
      if (allowed.includes(stored)) return stored;
    } catch {}
    return fallback();
  });
  const choose = (next: T) => {
    setValue(next);
    try { localStorage.setItem(key, next); } catch {}
  };
  return [value, choose] as const;
}

const still = matchMedia("(prefers-reduced-motion: reduce)");

/**
 * Real seconds, counted while the element is in view, up to `limit`. `paint` writes them to the page itself:
 * Preact does not render on each frame. When motion is reduced, the end shows at once.
 */
export function useClock<E extends HTMLElement>(limit: number, paint: (root: E, time: number) => void) {
  const ref = useRef<E>(null);
  const time = useRef(still.matches ? limit : 0);
  const draw = useRef(paint);
  const replay = useRef(() => {});

  // After a render too, so a change of language reaches the numbers.
  useLayoutEffect(() => {
    draw.current = paint;
    paint(ref.current!, time.current);
  });

  useEffect(() => {
    let frame = 0, last = 0, visible = false;
    const tick = (now: number) => {
      time.current = Math.min(limit, time.current + Math.max(0, now - last) / 1000);
      last = now;
      draw.current(ref.current!, time.current);
      frame = time.current < limit ? requestAnimationFrame(tick) : 0;
    };
    const run = () => {
      if (!visible || frame || time.current >= limit) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; visible ? run() : stop(); }, { threshold: 0.3 });
    observer.observe(ref.current!);
    replay.current = () => { time.current = 0; draw.current(ref.current!, 0); run(); };
    return () => { observer.disconnect(); stop(); };
  }, [limit]);

  return { ref, replay: () => replay.current() };
}

/** A number that runs to its new value. */
export function useCount(value: number, format: (value: number) => string) {
  const ref = useRef<HTMLParagraphElement>(null);
  const shown = useRef(value);
  useLayoutEffect(() => {
    const from = shown.current, start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = still.matches ? 1 : Math.min(1, Math.max(0, now - start) / 450);
      shown.current = value + (from - value) * (1 - t) ** 4;
      ref.current!.textContent = format(shown.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    tick(start);
    return () => cancelAnimationFrame(frame);
  }, [value, format]);
  return ref;
}

/** Writes only what changed, and so costs nothing on most frames. */
export const setText = (node: Element, text: string) => { if (node.textContent !== text) node.textContent = text; };

/** 3.3 or 3,3. The formatter is built once: it is the slow part. */
export const tenths = (locale: string) => new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format;
