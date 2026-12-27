import { fmtPct } from "@/lib/format";
import type { Bar } from "@/lib/types";

export function ResultBars({ bars }: { bars: Bar[] }) {
  const max = Math.max(...bars.map((b) => b.pct), 1);
  return (
    <ol className="grid gap-3">
      {bars.map((b, i) => (
        <li key={b.key}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0">
              <span className={i === 0 ? "font-bold" : "font-medium"}>{b.label}</span>
              {b.sub && <span className="ml-2 text-sm text-mute">{b.sub}</span>}
            </span>
            <span className="wide text-lg font-bold tabular-nums">{fmtPct(b.pct)}</span>
          </div>
          <div className="mt-1 h-3 overflow-hidden rounded-full bg-raised">
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${(b.pct / max) * 100}%`, backgroundColor: b.color }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}
