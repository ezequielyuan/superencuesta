import "server-only";
import type { PollInput } from "@/app/(panel)/admin/actions";
import { serviceClient } from "@/lib/supabase/service";
import { AiUnavailableError, extractPoll } from "./extract";
import { argentinaDate, hasPercentages, TrackerError } from "./index";
import { cleanUrl, readArticle } from "./news";
import { appearsInText, extractionHasMarkup, toDetails, toRows } from "./normalize";

/** `notes` avisa qué quedó sin completar o hay que revisar. */
export type ImportedPoll = { poll: PollInput; notes: string[] };

const HINT = "Copiá el texto de la nota y pegalo en el segundo campo.";

/**
 * Lee una nota y devuelve el formulario de carga completo, sin guardar nada. Usa el mismo extractor que el rastreador.
 * Es más tolerante que él porque siempre lo revisa una persona: lo dudoso queda vacío y con aviso, no se descarta.
 */
export async function importPoll(input: { source_url: string; text: string }): Promise<ImportedPoll> {
  if (!process.env.ANTHROPIC_API_KEY) throw new TrackerError("Falta configurar ANTHROPIC_API_KEY en el servidor.", 503);
  const db = serviceClient();
  if (!db) throw new TrackerError("Falta configurar SUPABASE_SERVICE_ROLE_KEY en el servidor.", 503);

  let url = "";
  try {
    if (input.source_url) url = cleanUrl(input.source_url);
  } catch (cause) {
    throw new TrackerError("El link no es válido. Tiene que ser la dirección pública de la nota.", 400, { cause });
  }

  // Con texto pegado, la página se consulta solo por el título y la fecha: si no abre, no importa.
  const page = url
    ? await readArticle(url).catch((cause: unknown) => {
        if (input.text) return null;
        throw new TrackerError(`No se pudo leer la nota desde el link. ${HINT}`, 422, { cause });
      })
    : null;
  const text = input.text || page!.text;
  if (!hasPercentages(text)) {
    throw new TrackerError(input.text ? "El texto pegado no tiene porcentajes para cargar." : `La página no muestra porcentajes: puede tener muro de registro o traerlos en una imagen. ${HINT}`, 422);
  }

  const candidates = await db.from("candidates").select("id,name").eq("is_active", true);
  if (candidates.error) throw new TrackerError("No se pudo leer la base de datos.", 502, { cause: candidates.error });

  const today = argentinaDate(new Date());
  const noteDate = page?.published ? argentinaDate(page.published) : null;
  const title = page?.title ?? "";
  const x = await extractPoll({ outlet: url && new URL(url).host, title, description: "" }, noteDate, text).catch((cause: unknown) => {
    if (cause instanceof AiUnavailableError) throw new TrackerError(cause.message, 502, { cause });
    throw new TrackerError("La IA no pudo analizar la nota. Probá de nuevo.", 502, { cause });
  });
  if (!x.is_valid_poll || x.office_type === "otro" || !x.results.length || x.results.length > 30 || extractionHasMarkup(x)) {
    throw new TrackerError("La IA no encontró una encuesta a presidente o gobernador 2027 con consultora y porcentajes. Podés cargarla a mano.", 422);
  }

  const details = toDetails(x);
  const notes: string[] = [];
  const time = /^\d{4}-\d{2}-\d{2}$/.test(x.publish_date) ? Date.parse(x.publish_date) : NaN;
  const dateOk = !Number.isNaN(time) && new Date(time).toISOString().startsWith(x.publish_date) && x.publish_date <= (noteDate ?? today);
  const publish_date = dateOk ? x.publish_date : (noteDate ?? "");
  if (!publish_date) notes.push("Falta la fecha: la nota no la dice.");
  const noProvince = x.office_type === "gobernador" && x.district_id === "NAC";
  if (noProvince) notes.push("Elegí la provincia: la nota no la deja clara.");

  // Un porcentaje que no está escrito en la nota no se carga: lo completa quien revisa.
  const source = `${title}\n${text}`;
  let missing = 0;
  const results = toRows(x.results, candidates.data).map((r) => {
    const ok = r.percentage >= 0 && r.percentage <= 100 && appearsInText(r.percentage, source);
    if (!ok) missing++;
    return { candidate_id: r.candidate_id ?? "", custom_label: r.custom_label ?? "", percentage: ok ? String(r.percentage) : "" };
  });
  if (missing) notes.push(`${missing === 1 ? "Un porcentaje quedó vacío" : `${missing} porcentajes quedaron vacíos`} porque no figura en la nota tal cual.`);

  return {
    poll: {
      id: null, status: "draft", office_type: x.office_type, district_id: noProvince ? "" : details.district_id, locality: details.locality ?? "",
      title: details.title ?? "", pollster: details.pollster ?? "", publish_date, sample_size: details.sample_size?.toString() ?? "",
      margin_of_error: details.margin_of_error ?? "", methodology: details.methodology ?? "", source_url: url, results,
    },
    notes,
  };
}
