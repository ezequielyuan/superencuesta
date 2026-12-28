"use client";

import { fmtPct } from "@/lib/format";
import type { Bar } from "@/lib/types";
import { CountUp } from "./CountUp";

/**
 * Barras que ocupan todo el alto disponible, con la letra más grande que entre según cuántas opciones hay y su largo.
 * Cada opción se desplaza a su puesto cuando cambia el orden.
 */
export function StageBars({ bars, values = true }: { bars: Bar[]; values?: boolean }) {
  const n = Math.max(bars.length, 1);
  const max = Math.max(...bars.map((b) => b.pct), 1);
  const longest = Math.max(...bars.map((b) => b.label.length), 1);
  const fontSize = `min(${42 / n}cqh, 7.5vmin, ${100 / (longest * 0.6 + (values ? 5 : 2))}cqw)`;
  const rank = new Map(bars.map((b, i) => [b.key, i]));
  // En el DOM van en orden fijo, para que el cambio de puesto sea un movimiento y no un salto.
  const fixed = [...bars].sort((a, b) => a.key.localeCompare(b.key));
  return (
    <ul className="relative min-h-0 flex-1 [container-type:size]" aria-label="Resultados">
      {fixed.map((b) => {
        const i = rank.get(b.key)!;
        return (
          <li key={b.key} className="absolute inset-x-0 flex flex-col justify-center transition-[top] duration-1000 ease-in-out" style={{ height: `${100 / n}%`, top: `${(i * 100) / n}%`, fontSize }}>
            <div className="flex items-baseline justify-between gap-[0.6em] leading-tight">
              <span className={`min-w-0 truncate ${i === 0 && values ? "font-extrabold" : "font-semibold"}`}>
                {!values && <span className="mr-[0.5em] inline-block size-[0.6em] rounded-full" style={{ backgroundColor: b.color }} aria-hidden />}
                {b.label}
              </span>
              {values && <span className="wide shrink-0 font-extrabold tabular-nums"><CountUp value={b.pct} format={fmtPct} /></span>}
            </div>
            {values && <div className="mt-[0.15em] h-[0.5em] overflow-hidden rounded-full bg-raised">
              <div className="h-full rounded-full transition-[width] duration-1000 ease-out" style={{ width: `${(b.pct / max) * 100}%`, backgroundColor: b.color }} />
            </div>}
          </li>
        );
      })}
    </ul>
  );
}
