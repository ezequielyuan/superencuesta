"use client";

import { memo, type KeyboardEvent } from "react";
import { PROVINCES } from "@/lib/districts";
import { fmtPct } from "@/lib/format";
import { MAP_PATHS } from "@/lib/map-paths";
import type { Leader } from "@/lib/results";

type Props = {
  leaders: Record<string, Leader | null>;
  selected: string;
  onSelect: (id: string) => void;
  className?: string;
};

/** Recuadros ampliados: distritos demasiado chicos o alejados para tocar en el celular. */
const INSETS = [
  { id: "CABA", label: "CABA", x: 566, y: 552, w: 186, h: 124, viewBox: "612.5 330 10.6 5.6", labelX: 576 },
  { id: "TDF", label: "T. del Fuego y Malvinas", x: 566, y: 704, w: 186, h: 124, viewBox: "376 842 268 162", labelX: 576 },
];

/** Con resultado propio, color pleno; con el resultado general, el mismo color atenuado. */
export const GENERAL_OPACITY = 0.35;

export const ArgentinaMap = memo(function ArgentinaMap({ leaders, selected, onSelect, className = "mx-auto h-auto max-h-[78dvh] w-full max-w-sm" }: Props) {
  const fill = (id: string) => leaders[id]?.color ?? "var(--map-empty)";
  const fillOpacity = (id: string) => (leaders[id]?.general ? GENERAL_OPACITY : 1);
  const label = (id: string, name: string) => {
    const l = leaders[id];
    return l ? `${name}: ${l.general ? `${l.general}: ` : ""}${l.label}, ${fmtPct(l.pct)}` : `${name}: sin datos cargados`;
  };
  const interactive = (id: string, name: string) => ({
    role: "button",
    tabIndex: 0,
    "aria-pressed": selected === id,
    "aria-label": label(id, name),
    onClick: () => onSelect(id),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onSelect(id);
      }
    },
  });
  // El seleccionado se dibuja al final para que su borde no quede tapado por los vecinos.
  const order = [...PROVINCES].sort((a, b) => Number(a.id === selected) - Number(b.id === selected));

  return (
    <svg viewBox="262 -6 500 1012" className={`block select-none ${className}`} role="group" aria-label="Mapa de Argentina por provincia">
      {order.map((p) => (
        <path
          key={p.id}
          id={`mapa-${p.id}`}
          d={MAP_PATHS[p.id]}
          fill={fill(p.id)}
          fillOpacity={fillOpacity(p.id)}
          stroke={selected === p.id ? "var(--accent)" : "var(--map-stroke)"}
          strokeWidth={selected === p.id ? 5 : 1.5}
          strokeLinejoin="round"
          className="cursor-pointer outline-none transition-[fill] hover:brightness-125 focus-visible:stroke-[var(--accent)] focus-visible:[stroke-width:5]"
          {...interactive(p.id, p.name)}
        >
          <title>{label(p.id, p.name)}</title>
        </path>
      ))}

      <path d="M622 336 L659 552" stroke="var(--mute)" strokeWidth="1.5" strokeDasharray="5 5" fill="none" pointerEvents="none" />

      {INSETS.map((s) => {
        const name = PROVINCES.find((p) => p.id === s.id)!.name;
        const on = selected === s.id;
        return (
          <g key={s.id} aria-hidden="true" className="cursor-pointer" onClick={() => onSelect(s.id)}>
            <title>{label(s.id, name)}</title>
            <rect x={s.x} y={s.y} width={s.w} height={s.h} rx="12" fill="var(--bg)" stroke={on ? "var(--accent)" : "var(--line)"} strokeWidth={on ? 5 : 2} />
            <svg x={s.x + 8} y={s.y + 28} width={s.w - 16} height={s.h - 36} viewBox={s.viewBox}>
              <path d={MAP_PATHS[s.id]} fill={fill(s.id)} fillOpacity={fillOpacity(s.id)} stroke="var(--mute)" strokeWidth="0.75" vectorEffect="non-scaling-stroke" />
            </svg>
            <text x={s.labelX} y={s.y + 20} fontSize="16" fontWeight="600" fill="var(--ink)">
              {s.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
});
