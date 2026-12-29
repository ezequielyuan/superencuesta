import "server-only";
import { serviceClient } from "@/lib/supabase/service";
import { AiUnavailableError, extractPoll } from "./extract";
import { fetchNews, readArticle, resolveUrl, type NewsItem } from "./news";
import { isSamePoll, toDraft, type DraftPoll } from "./normalize";

const TIME_BUDGET_MS = 200_000; // las rutas tienen maxDuration = 300
const MAX_AI_CALLS = 40; // tope de gasto por corrida; el resto queda para la próxima
const CONCURRENCY = 5;
const RELEVANT = /encuest|sondeo|intenci[oó]n|vot[oa]|gobernador|gobernaci[oó]n|jef[ea] de gobierno|balot|ballot|medici[oó]n|consultor|elecci|2027/i;

export type TrackerSummary = {
  /** Notas únicas de los últimos 7 días. scanned = inserted_drafts + skipped + failed + pending */
  scanned: number;
  inserted_drafts: number;
  /** Ya conocidas, repetidas o sin una encuesta utilizable. */
  skipped: number;
  /** No se pudieron leer o analizar: se reintentan en la próxima corrida. */
  failed: number;
  /** Quedaron afuera por tiempo o por el tope de análisis. */
  pending: number;
};

/** Error con un texto apto para mostrar en el panel. */
export class TrackerError extends Error {
  constructor(message: string, readonly status: number, options?: ErrorOptions) {
    super(message, options);
  }
}

export const argentinaDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(d);

/** Al menos dos porcentajes escritos: con menos no hay resultados que extraer. */
export const hasPercentages = (text: string) => (text.match(/\d\s?%|\d\s+(?:puntos|por ciento)/gi)?.length ?? 0) >= 2;

export async function runPollTracker(): Promise<TrackerSummary> {
  const db = serviceClient();
  if (!db) throw new TrackerError("Falta configurar SUPABASE_SERVICE_ROLE_KEY en el servidor.", 503);
  if (!process.env.ANTHROPIC_API_KEY) throw new TrackerError("Falta configurar ANTHROPIC_API_KEY en el servidor.", 503);
  const deadline = Date.now() + TIME_BUDGET_MS;

  const news = await fetchNews().catch((cause) => {
    throw new TrackerError("No se pudo leer Google News. Probá de nuevo en unos minutos.", 502, { cause });
  });
  const [tracked, candidates] = await Promise.all([
    // Alcanza con lo reciente: el feed solo trae notas de los últimos 7 días.
    db.from("tracked_articles").select("news_id").gte("created_at", new Date(Date.now() - 8 * 86_400_000).toISOString()).order("created_at", { ascending: false }),
    db.from("candidates").select("id,name").eq("is_active", true),
  ]);
  const readError = tracked.error ?? candidates.error;
  if (readError) throw new TrackerError("No se pudo leer la base de datos.", 502, { cause: readError });

  const seen = new Set(tracked.data!.map((t) => t.news_id));
  const queue = news.filter((n) => !seen.has(n.id) && RELEVANT.test(n.title));
  const summary: TrackerSummary = { scanned: news.length, inserted_drafts: 0, skipped: news.length - queue.length, failed: 0, pending: 0 };
  let aiCalls = 0;
  let fatal: AiUnavailableError | null = null;
  let saving: Promise<unknown> = Promise.resolve();

  const remember = async (n: NewsItem, url: string, outcome: "draft" | "not_poll" | "duplicate") => {
    const { error } = await db.from("tracked_articles").upsert({ news_id: n.id, url, outcome });
    if (error) throw new Error(`tracked_articles: ${error.message}`);
  };

  const save = async (n: NewsItem, draft: DraftPoll) => {
    const url = draft.poll.source_url;
    const known = await db
      .from("polls")
      .select("district_id,office_type,pollster,publish_date,source_url,poll_results(candidate_id,custom_label,percentage)")
      .eq("district_id", draft.poll.district_id);
    if (known.error) throw new Error(`polls: ${known.error.message}`);
    if (known.data.some((k) => k.source_url === url || isSamePoll(draft, k))) {
      await remember(n, url, "duplicate");
      return false;
    }
    // Reservar la nota antes de insertar evita borradores dobles si coinciden el cron y el botón.
    const claim = await db.from("tracked_articles").insert({ news_id: n.id, url, outcome: "draft" });
    if (claim.error?.code === "23505") return false;
    if (claim.error) throw new Error(`tracked_articles: ${claim.error.message}`);
    const { error } = await db.rpc("save_poll", { p_id: null as unknown as string, p_poll: draft.poll, p_results: draft.results });
    if (error) {
      await db.from("tracked_articles").delete().eq("news_id", n.id);
      throw new Error(`save_poll: ${error.message}`);
    }
    return true;
  };

  /** true = borrador nuevo, false = descartada, null = sin cupo de análisis. */
  const processItem = async (n: NewsItem): Promise<boolean | null> => {
    const url = await resolveUrl(n.id);
    const [inPolls, inTracked] = await Promise.all([
      db.from("polls").select("id").eq("source_url", url).limit(1),
      db.from("tracked_articles").select("news_id").eq("url", url).limit(1),
    ]);
    const error = inPolls.error ?? inTracked.error;
    if (error) throw new Error(`dedupe: ${error.message}`);
    if (inPolls.data!.length || inTracked.data!.length) {
      await remember(n, url, "duplicate");
      return false;
    }

    const { text } = await readArticle(url);
    // Sin porcentajes se descarta sin gastar en IA.
    if (!hasPercentages(text)) {
      await remember(n, url, "not_poll");
      return false;
    }
    if (aiCalls >= MAX_AI_CALLS) return null;
    aiCalls++;
    const date = argentinaDate(n.published);
    const draft = toDraft(await extractPoll(n, date, text), candidates.data!, { url, text: `${n.title}\n${text}`, date });
    if (!draft) {
      await remember(n, url, "not_poll");
      return false;
    }
    // De a uno, para que dos notas sobre la misma encuesta no generen dos borradores.
    const turn = saving.then(() => save(n, draft));
    saving = turn.catch(() => undefined);
    return turn;
  };

  const worker = async () => {
    for (let n = queue.shift(); n; n = queue.shift()) {
      if (fatal || Date.now() > deadline) {
        summary.pending++;
        continue;
      }
      try {
        const inserted = await processItem(n);
        if (inserted === null) summary.pending++;
        else if (inserted) summary.inserted_drafts++;
        else summary.skipped++;
      } catch (error) {
        if (error instanceof AiUnavailableError) fatal = error;
        summary.failed++;
        console.warn("poll-tracker", n.outlet, "|", n.title, "|", error instanceof Error ? error.message : error);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const stopped = fatal as AiUnavailableError | null;
  if (stopped) throw new TrackerError(stopped.message, 502, { cause: stopped.cause });
  console.info("poll-tracker", summary);
  return summary;
}

/** Respuesta HTTP común a las dos rutas que lanzan el rastreador. */
export async function trackerResponse() {
  try {
    return Response.json(await runPollTracker());
  } catch (error) {
    console.error("poll-tracker", error);
    const known = error instanceof TrackerError;
    return Response.json({ error: known ? error.message : "La búsqueda falló. Probá de nuevo." }, { status: known ? error.status : 500 });
  }
}
