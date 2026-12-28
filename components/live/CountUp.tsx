"use client";

import { useEffect, useRef, useState } from "react";

const MS = 900;

/** Número que avanza suave hasta su nuevo valor. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    const from = current.current;
    if (from === value) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(t) {
      const k = Math.min(1, Math.max(0, (t - start) / MS));
      current.current = k === 1 ? value : from + (value - from) * (1 - (1 - k) ** 3);
      setShown(current.current);
      if (k < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{format(shown)}</>;
}
