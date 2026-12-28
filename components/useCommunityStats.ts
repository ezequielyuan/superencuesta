"use client";

import { useCallback, useEffect, useState } from "react";
import type { Phase } from "@/lib/poll-schedule";
import type { VoteStat } from "@/lib/types";

const REFRESH_MS = 15_000;
const LIVE_MS = 10_000;

/**
 * Resultados en vivo mientras la pestaña está visible. Con las urnas cerradas se leen una vez y quedan fijos.
 * `broadcast` (/vivo) lee cada 10 segundos, también con la ventana tapada, como queda al capturarla con OBS.
 */
export function useCommunityStats(pollId: string | undefined, phase: Phase = "open", broadcast = false) {
  const [stats, setStats] = useState<VoteStat[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    async (fresh = false) => {
      if (!pollId) return;
      try {
        // `t` saltea la caché del CDN para que quien vota vea su voto al instante.
        // En transmisión cambia cada 5 segundos: datos al día, compartidos entre quienes miran.
        // `final` separa la caché del resultado definitivo de la que quedó con las urnas abiertas.
        const res = await fetch(`/api/results?poll=${pollId}${phase === "closed" ? "&final=1" : ""}${fresh ? `&t=${Date.now()}` : broadcast ? `&t=${Math.floor(Date.now() / 5000)}` : ""}`);
        if (!res.ok) throw new Error(String(res.status));
        setStats(((await res.json()) as { stats: VoteStat[] }).stats);
        setFailed(false);
      } catch {
        setFailed(true);
      }
    },
    [pollId, phase, broadcast],
  );

  useEffect(() => {
    if (phase === "scheduled") return;
    const tick = () => {
      if (broadcast || document.visibilityState === "visible") void load();
    };
    const first = setTimeout(() => (phase === "closed" ? void load() : tick()), 0);
    // Al cerrar, una segunda lectura suma los votos que entraron en el último segundo.
    const timer = phase === "closed" ? setTimeout(() => void load(), 8000) : setInterval(tick, broadcast ? LIVE_MS : REFRESH_MS);
    return () => {
      clearTimeout(first);
      clearTimeout(timer);
    };
  }, [load, phase, broadcast]);

  return { stats, failed, refresh: useCallback(() => load(true), [load]) };
}

export type LiveStats = ReturnType<typeof useCommunityStats>;
