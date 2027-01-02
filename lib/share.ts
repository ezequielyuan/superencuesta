import { externalNote, isExternal, sourceName } from "./external";
import { fmtDayTime, fmtWindow, type Phase } from "./poll-schedule";
import { fmtVotes } from "./format";
import { communityBars } from "./results";
import { SITE_URL } from "./site";
import type { CommunityPoll, ShareData, VoteStat } from "./types";

export function shareText(poll: CommunityPoll, phase: Phase) {
  const { question } = poll;
  if (isExternal(poll)) return `📊 Resultado final · ${sourceName(poll)}: ${question} 👇`;
  if (phase === "scheduled") return `⏰ Agendalo: ${question} — Abren las urnas en SuperEncuesta 👇`;
  if (phase === "closed") return `📊 Resultados finales en SuperEncuesta: ${question} 👇`;
  return `🗳 ¡Votá ahora en SuperEncuesta! ${question} — 1 voto por dispositivo 👇`;
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** `desktop` abre WhatsApp Web directamente, sin la página intermedia que ofrece la app. */
export function shareLinks(text: string, url: string, desktop = false) {
  return {
    whatsapp: `https://${desktop ? "web" : "api"}.whatsapp.com/send?text=${encodeURIComponent(`${text} ${url}`)}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  };
}

/** Placa para difundir la encuesta: invita a votar y, con las urnas cerradas, muestra el resultado final. */
export function pollPlate(poll: CommunityPoll, phase: Phase, stats: VoteStat[] | null): ShareData {
  const { bars, total } = communityBars(poll, stats ?? [], {});
  const base = { title: poll.question, fileName: `superencuesta-${poll.slug}`, text: shareText(poll, phase), url: `${SITE_URL}/encuestas/${poll.slug}` };
  if (isExternal(poll)) return { ...base, kicker: `Resultado final · ${sourceName(poll)}`, segment: fmtVotes(total), bars, footnote: externalNote(poll) };
  if (phase === "closed" && total) {
    return { ...base, kicker: "Resultado final · Votación de la comunidad", segment: "Total general", bars, footnote: `${fmtVotes(total)}. Consulta abierta, no es una muestra representativa.` };
  }
  const when = fmtWindow(poll);
  return {
    ...base,
    kicker: "Votación de la comunidad",
    segment: phase === "scheduled" ? `Abre el ${fmtDayTime(poll.starts_at!)}` : phase === "open" ? "¡Votá ahora!" : "Urnas cerradas",
    bars: poll.options.map((o) => ({ key: o.id, label: o.label, color: o.color, pct: 0 })),
    optionsOnly: true,
    footnote: `${when ? `Urnas: ${when} (hora argentina). ` : ""}1 voto por dispositivo. Consulta abierta, no es una muestra representativa.`,
  };
}
