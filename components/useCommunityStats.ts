"use client";

import { useCallback, useEffect, useState } from "react";
import type { Phase } from "@/lib/poll-schedule";
import type { VoteStat } from "@/lib/types";

const REFRESH_MS = 15_000;

/** Resultados en vivo mientras la pestaña está visible. Con las urnas cerradas se leen una vez y quedan fijos. */
export function useCommunityStats(pollId: string | undefined, phase: Phase = "open") {
  const [stats, setStats] = useState<VoteStat[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    async (fresh = false) => {
      if (!pollId) return;
      try {
        // `t` saltea la caché del CDN para que quien vota vea su voto al instante.
        // `final` separa la caché del resultado definitivo de la que quedó con las urnas abiertas.
        const res = await fetch(`/api/results?poll=${pollId}${phase === "closed" ? "&final=1" : ""}${fresh ? `&t=${Date.now()}` : ""}`);
        if (!res.ok) throw new Error(String(res.status));
        setStats(((await res.json()) as { stats: VoteStat[] }).stats);
        setFailed(false);
      } catch {
        setFailed(true);
      }
    },
    [pollId, phase],
  );

  useEffect(() => {
    if (phase === "scheduled") return;
    const tick = () => {
      if (document.visibilityState === "visible") void load();
    };
    const first = setTimeout(phase === "closed" ? load : tick, 0);
    // Al cerrar, una segunda lectura suma los votos que entraron en el último segundo.
    const timer = phase === "closed" ? setTimeout(load, 8000) : setInterval(tick, REFRESH_MS);
    return () => {
      clearTimeout(first);
      clearTimeout(timer);
    };
  }, [load, phase]);

  return { stats, failed, refresh: useCallback(() => load(true), [load]) };
}

export type LiveStats = ReturnType<typeof useCommunityStats>;
