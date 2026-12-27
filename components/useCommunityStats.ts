"use client";

import { useCallback, useEffect, useState } from "react";
import type { VoteStat } from "@/lib/types";

const REFRESH_MS = 15_000;

/** Resultados en vivo: se actualizan solos mientras la pestaña está visible. */
export function useCommunityStats(pollId: string | undefined) {
  const [stats, setStats] = useState<VoteStat[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    async (fresh = false) => {
      if (!pollId) return;
      try {
        // `t` saltea la caché del CDN para que quien vota vea su voto al instante.
        const res = await fetch(`/api/results?poll=${pollId}${fresh ? `&t=${Date.now()}` : ""}`);
        if (!res.ok) throw new Error(String(res.status));
        setStats(((await res.json()) as { stats: VoteStat[] }).stats);
        setFailed(false);
      } catch {
        setFailed(true);
      }
    },
    [pollId],
  );

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void load();
    };
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, REFRESH_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  return { stats, failed, refresh: useCallback(() => load(true), [load]) };
}

export type LiveStats = ReturnType<typeof useCommunityStats>;
