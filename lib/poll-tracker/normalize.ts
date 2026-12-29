import { districtName } from "@/lib/districts";
import { hasMarkup } from "@/lib/validate";
import type { OfficeType } from "@/lib/office";
import type { Extraction } from "./extract";

type CandidateRef = { id: string; name: string };
export type ResultRow = { candidate_id: string | null; custom_label: string | null; percentage: number };

const tokens = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\([^)]*\)/g, " ").split(/[^a-z0-9]+/).filter(Boolean);
export const nameKey = (s: string) => tokens(s).join(" ");

const UNDECIDED = /^(ns nc|nsnc|ns|nc|no sabe.*|no contesta.*|indecis[oa]s?.*)$/;
const OTHERS = /^(otr[oa]s?|otr[oa]s? (candidat[oa]s?|espacios?|partidos?|fuerzas?|opcion(es)?))$/;

/** Coincide por nombre completo, apellido o inicial + apellido. "Karina Milei" no es "Javier Milei". */
export function matchCandidate(name: string, candidates: CandidateRef[]): CandidateRef | null {
  const key = nameKey(name);
  if (!key) return null;
  const find = (test: RegExp) => candidates.find((c) => test.test(nameKey(c.name))) ?? null;
  if (UNDECIDED.test(key)) return find(UNDECIDED);
  if (OTHERS.test(key)) return find(OTHERS);
  const given = key.split(" ");
  const hits = candidates.filter((c) => {
    const own = tokens(c.name);
    const surname = own.at(-1);
    if (own.length < 2 || !surname || !given.includes(surname)) return false;
    // El apellido solo, el nombre completo con agregados, o cada palabra (o inicial) dentro del nombre.
    return own.every((t) => given.includes(t)) || given.every((t) => own.some((o) => o === t || (t.length === 1 && o.startsWith(t))));
  });
  return hits.length === 1 ? hits[0] : null;
}

/** Los porcentajes tienen que estar escritos en la nota: descarta números inventados por la IA. */
export function appearsInText(n: number, text: string) {
  const [int, dec] = String(n).split(".");
  return new RegExp(`(?<![\\d.,])${int}${dec ? `[.,]${dec}0*` : "(?:[.,]0+)?"}(?![\\d]|[.,]\\d)`).test(text);
}

export type DraftPoll = {
  poll: {
    district_id: string; office_type: OfficeType; locality: string | null; title: string | null; pollster: string; publish_date: string; sample_size: number | null;
    margin_of_error: string | null; methodology: string | null; source_url: string; status: "draft";
  };
  results: ResultRow[];
};

const MAX_RESULTS = 15;
const MAX_SUM = 105; // tolera redondeos de la consultora; al editar a mano, el panel exige 101

const clean = (s: string | null, max: number) => s?.replace(/\s+/g, " ").trim().slice(0, max) || null;

/** La IA intentó escribir HTML o un enlace ejecutable en algún campo de texto. */
export const extractionHasMarkup = (x: Extraction) =>
  [x.pollster, x.contest, x.locality, x.publish_date, x.margin_of_error, x.methodology, ...x.results.map((r) => r.candidate_name)].some((t) => t && hasMarkup(t));

/** Asocia cada resultado con un candidato cargado, sin usar dos veces el mismo. */
export function toRows(results: Extraction["results"], candidates: CandidateRef[]): ResultRow[] {
  const used = new Set<string>();
  return results.map((r) => {
    const match = matchCandidate(r.candidate_name, candidates);
    const id = match && !used.has(match.id) ? match.id : null;
    if (id) used.add(id);
    return { candidate_id: id, custom_label: id ? null : clean(r.candidate_name, 80), percentage: Math.round(r.percentage * 100) / 100 };
  });
}

/** Campos descriptivos ya limpios, comunes al rastreador y al importador del panel. */
export function toDetails(x: Extraction) {
  const locality = clean(x.locality, 80);
  const place = nameKey(locality ?? "").replace(/^(toda )?(la )?provincia (de |del )?/, "");
  const whole = !place || [districtName(x.district_id), "argentina", "nacional", "todo el pais", ...(x.district_id === "CABA" ? ["caba"] : [])].some((n) => nameKey(n) === place);
  return {
    district_id: x.district_id, locality: whole ? null : locality, title: clean(x.contest, 200), pollster: clean(x.pollster, 120),
    sample_size: x.sample_size && x.sample_size >= 1 && x.sample_size < 1_000_000 ? Math.round(x.sample_size) : null,
    margin_of_error: clean(x.margin_of_error, 60), methodology: clean(x.methodology, 1000),
  };
}

/** Valida la extracción y la convierte a filas. Devuelve null si no es una encuesta a presidente o gobernador utilizable. */
export function toDraft(x: Extraction, candidates: CandidateRef[], source: { url: string; text: string; date: string }): DraftPoll | null {
  const { pollster, ...details } = toDetails(x);
  if (!x.is_valid_poll || x.office_type === "otro" || (x.office_type === "gobernador" && x.district_id === "NAC") || !pollster || x.results.length < 2 || x.results.length > MAX_RESULTS) return null;
  if (extractionHasMarkup(x)) return null;
  const valid = x.results.every((r) => r.candidate_name.trim() && Number.isFinite(r.percentage) && r.percentage >= 0 && r.percentage <= 100 && appearsInText(r.percentage, source.text));
  if (!valid || x.results.reduce((sum, r) => sum + r.percentage, 0) > MAX_SUM) return null;

  // Fechas imposibles (futuras o de hace más de 60 días): se usa la de la nota.
  const time = /^\d{4}-\d{2}-\d{2}$/.test(x.publish_date) ? Date.parse(x.publish_date) : NaN;
  const note = Date.parse(source.date);
  const dateOk = time <= note && time >= note - 60 * 86_400_000 && new Date(time).toISOString().startsWith(x.publish_date);
  return {
    poll: {
      ...details, pollster, office_type: x.office_type, publish_date: dateOk ? x.publish_date : source.date, source_url: source.url, status: "draft",
    },
    results: toRows(x.results, candidates),
  };
}

const GENERIC = /^(y|e|la|el|los|las|de|del|consultora|consultores|consultoria|encuestadora|universidad|opinion|publica|argentina)$/;

/** "Factoría y Sentimientos Públicos" y "la consultora Sentimientos Públicos" son la misma. */
function samePollster(a: string, b: string) {
  if (nameKey(a) === nameKey(b)) return true;
  const [short, long] = [a, b].map((s) => tokens(s).filter((t) => !GENERIC.test(t))).sort((x, y) => x.length - y.length);
  return short.length > 0 && short.every((t) => long.includes(t));
}

type Known = { district_id: string; office_type: string; pollster: string; publish_date: string; poll_results: { candidate_id: string | null; custom_label: string | null; percentage: number }[] };

/** La misma encuesta contada por otro medio: igual distrito, cargo, consultora y fecha cercana, con dos o más porcentajes iguales. */
export function isSamePoll(draft: DraftPoll, known: Known) {
  if (draft.poll.district_id !== known.district_id || draft.poll.office_type !== known.office_type || !samePollster(draft.poll.pollster, known.pollster)) return false;
  if (Math.abs(Date.parse(draft.poll.publish_date) - Date.parse(known.publish_date)) > 15 * 86_400_000) return false;
  const label = (r: { candidate_id: string | null; custom_label: string | null }) => r.candidate_id ?? nameKey(r.custom_label ?? "");
  const same = draft.results.filter((r) => known.poll_results.some((k) => label(k) === label(r) && Math.abs(Number(k.percentage) - r.percentage) < 0.6));
  return same.length >= 2;
}
