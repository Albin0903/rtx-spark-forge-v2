import { useEffect, useRef, useState } from "react";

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

/** Seconds since the element came into view, in real time, up to `limit`. Shows the end at once when motion is reduced. */
export function useClock<E extends HTMLElement>(limit: number) {
  const ref = useRef<E>(null);
  const [time, setTime] = useState(() => (matchMedia("(prefers-reduced-motion: reduce)").matches ? limit : 0));
  const [visible, setVisible] = useState(false);
  const running = visible && time < limit;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.3 });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const step = Math.max(0, now - last) / 1000;
      last = now;
      setTime((t) => Math.min(limit, t + step));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [running, limit]);

  return { ref, time, replay: () => setTime(0) };
}
