import { isExternal } from "./external";
import type { Bar, CommunityPoll, Poll, VoteStat } from "./types";

export const EMPATE_COLOR = "#A8A29E";

export type Leader = { label: string; color: string; pct: number };

export function pollBars(poll: Poll): Bar[] {
  return poll.results
    .map((r, i) => ({ key: `${r.candidate_id ?? r.label}-${i}`, label: r.label, sub: r.party, color: r.color, pct: r.percentage }))
    .sort((a, b) => b.pct - a.pct);
}

export type StatFilter = { district?: string | null; age?: string | null };

/** Barras + total de la comunidad para un filtro. district null o NAC = todos. Las importadas de redes no tienen desglose: dan siempre el total. */
export function communityBars(poll: CommunityPoll, stats: VoteStat[], { district, age }: StatFilter) {
  if (isExternal(poll)) {
    const bars: Bar[] = poll.options.map((o) => ({ key: o.id, label: o.label, color: o.color, pct: o.pct ?? 0 })).sort((a, b) => b.pct - a.pct);
    return { bars, total: poll.external_total_votes };
  }
  const counts = new Map<string, number>();
  let total = 0;
  for (const s of stats) {
    if (district && district !== "NAC" && s.district_id !== district) continue;
    if (age && s.age_range !== age) continue;
    counts.set(s.option_id, (counts.get(s.option_id) ?? 0) + s.votes);
    total += s.votes;
  }
  const bars: Bar[] = poll.options
    .map((o) => ({ key: o.id, label: o.label, color: o.color, pct: total ? ((counts.get(o.id) ?? 0) / total) * 100 : 0 }))
    .sort((a, b) => b.pct - a.pct);
  return { bars, total };
}

/** Primera posición, o "Empate" si las dos primeras coinciden. */
export function leaderOf(bars: Bar[]): Leader | null {
  if (!bars.length || bars[0].pct <= 0) return null;
  const [a, b] = bars;
  if (b && b.pct === a.pct) return { label: "Empate", color: EMPATE_COLOR, pct: a.pct };
  return { label: a.label, color: a.color, pct: a.pct };
}
