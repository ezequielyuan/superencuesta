import { fmtVotes } from "./format";
import type { CommunityPoll } from "./types";

/** Resultado cerrado que se trajo de una de nuestras redes: no se vota acá ni tiene desglose por provincia. */
export type ExternalPoll = CommunityPoll & { external_source: string; external_total_votes: number };
export const isExternal = (p: CommunityPoll): p is ExternalPoll => p.external_source !== null && p.external_total_votes !== null;

/** "Encuesta en X (@SuperEncuestaAR)" -> "Encuesta en X" */
export const sourceName = (p: ExternalPoll) => p.external_source.replace(/\s*\([^)]*\)$/, "") || p.external_source;

/** "Encuesta en X (@SuperEncuestaAR)" -> "Sondeo en X" */
export const surveyName = (p: ExternalPoll) => sourceName(p).replace(/^Encuesta\b/, "Sondeo");

const NETWORKS: Record<string, string> = { "x.com": "X", "twitter.com": "X", "instagram.com": "Instagram", "facebook.com": "Facebook", "tiktok.com": "TikTok", "youtube.com": "YouTube" };

/** "Ver el post original en X", según el link. */
export function postLabel(url: string) {
  const host = URL.canParse(url) ? new URL(url).hostname.replace(/^(www|m|mobile)\./, "") : "";
  return Object.hasOwn(NETWORKS, host) ? `Ver el post original en ${NETWORKS[host]}` : "Ver el post original";
}

export const externalNote = (p: ExternalPoll) => `${fmtVotes(p.external_total_votes)}. ${p.external_source}. Consulta abierta, no es una muestra representativa.`;
