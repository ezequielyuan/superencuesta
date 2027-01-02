"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { PUBLIC_TAG } from "@/lib/data";
import { invalidAdsTxtLine, parseAdClient, parseAdSlot } from "@/lib/adsense";
import { DISTRICT_BY_ID } from "@/lib/districts";
import { isHttpUrl, slugify } from "@/lib/format";
import { OFFICE_TYPES, type OfficeType } from "@/lib/office";
import { fromArgentinaInput } from "@/lib/poll-schedule";
import { adminClient } from "@/lib/supabase/server";
import type { SiteSettings } from "@/lib/types";
import { hasMarkup, stripControl } from "@/lib/validate";

export type Result = { ok: true } | { ok: false; error: string };
type Db = NonNullable<Awaited<ReturnType<typeof adminClient>>>;
type DbResult = { error: { message: string; code?: string } | null };

const err = (error: string): Result => ({ ok: false, error });

// ---------- Esquemas: TypeScript no controla nada en ejecución. Los campos que no figuran acá se descartan. ----------

/** Texto de varias líneas sin límite de contenido, para campos que tienen su propio control de formato. */
const raw = (label: string, max: number) =>
  z.string(`${label}: dato inválido.`).transform((s) => stripControl(s).trim()).pipe(z.string().max(max, `${label}: hasta ${max} caracteres.`));
const text = (label: string, max: number) => raw(label, max).refine((s) => !hasMarkup(s), `${label}: no puede contener código HTML.`);
const required = (label: string, max: number, message: string) => text(label, max).refine(Boolean, message);
const link = (max: number, message: string) => raw("Link", max).refine((s) => !s || (isHttpUrl(s) && URL.canParse(s) && !/[<>"]/.test(s)), message);
const id = z.guid("El identificador no es válido.");
const color = z.string("El color no es válido.").regex(/^#[0-9a-f]{6}$/i, "El color no es válido.");
const status = z.enum(["draft", "published"], "El estado no es válido.");
const bool = z.boolean("Dato inválido.");

const percentage = z
  .string("Los porcentajes van de 0 a 100.")
  .trim()
  .regex(/^\d{1,3}([.,]\d{1,4})?$/, "Los porcentajes van de 0 a 100.")
  .transform((s) => Number(s.replace(",", ".")))
  .refine((n) => n <= 100, "Los porcentajes van de 0 a 100.");

const schedule = {
  badge_label: text("Etiqueta", 40),
  starts_at: z.string("La fecha de apertura no es válida.").max(16, "La fecha de apertura no es válida."),
  ends_at: z.string("La fecha de cierre no es válida.").max(16, "La fecha de cierre no es válida."),
};

const PollSchema = z.object({
  id: id.nullable(),
  district_id: z.string("Elegí un distrito.").refine((d) => Object.hasOwn(DISTRICT_BY_ID, d) && d !== "EXT", "Elegí un distrito."),
  office_type: z.enum(OFFICE_TYPES, "Elegí el cargo."),
  locality: text("Localidad", 80),
  title: text("Título", 200),
  pollster: required("Consultora", 120, "Falta la consultora."),
  publish_date: z.iso.date("Falta la fecha o no es válida."),
  sample_size: z.string("La cantidad de casos tiene que ser un número entero.").regex(/^\d{0,8}$/, "La cantidad de casos tiene que ser un número entero."),
  margin_of_error: text("Margen de error", 60),
  methodology: text("Metodología", 1000),
  source_url: link(1000, "La fuente tiene que ser un enlace que empiece con https://"),
  status,
  results: z
    .array(
      z.object({
        candidate_id: z.union([id, z.literal("")], "El candidato no es válido."),
        custom_label: text("Nombre", 80),
        percentage,
      }),
      "Cargá al menos un resultado.",
    )
    .min(1, "Cargá al menos un resultado.")
    .max(30, "Se pueden cargar hasta 30 resultados."),
});

const CommunitySchema = z.object({
  ...schedule,
  question: required("Pregunta", 200, "Escribí la pregunta."),
  description: text("Descripción", 500),
  options: z.array(z.object({ label: text("Opción", 80), color_hex: color }), "Cargá al menos dos opciones.").max(20, "Se pueden cargar hasta 20 opciones."),
});

const CommunityContentSchema = CommunitySchema.pick({ question: true, description: true, badge_label: true }).extend({
  id,
  options: z.array(z.object({ id, label: required("Opción", 80, "Ninguna opción puede quedar sin nombre."), color_hex: color }), "Las opciones no son válidas.").max(100, "Las opciones no son válidas."),
});

const ExternalSchema = z.object({
  question: required("Pregunta", 200, "Escribí la pregunta."),
  source: required("Fuente", 80, "Falta la fuente."),
  url: link(1000, "El link al post tiene que empezar con https://"),
  badge_label: schedule.badge_label,
  ends_at: schedule.ends_at,
  total_votes: z.string("El total de votos no es válido.").trim().regex(/^\d{1,8}$/, "El total de votos tiene que ser un número entero, sin puntos.").transform(Number).refine((n) => n > 0, "El total de votos tiene que ser mayor que cero."),
  options: z
    .array(z.object({ label: required("Opción", 80, "Ninguna opción puede quedar sin nombre."), color_hex: color, percentage }), "Cargá al menos dos opciones.")
    .min(2, "Cargá al menos dos opciones.")
    .max(20, "Se pueden cargar hasta 20 opciones."),
});

const CandidateSchema = z.object({
  id: id.nullable(),
  name: required("Nombre", 80, "Falta el nombre."),
  party_coalition: text("Espacio político", 80),
  color_hex: color,
  display_order: z.number("El orden no es válido.").int("El orden tiene que ser un número entero.").min(-9999, "El orden no es válido.").max(9999, "El orden no es válido."),
  is_active: bool,
});

const donation = link(500, "Los links de donación tienen que empezar con https://");
const SettingsSchema = z.object({
  donations: z.object({ cafecito: donation, mercadopago: donation, ceneka: donation }),
  banners: z
    .array(
      z.object({
        id: text("Banner", 64),
        kind: z.enum(["youtube", "sponsor"], "El tipo de banner no es válido."),
        title: required("Título del banner", 120, "Cada banner necesita un título y un link que empiece con https://"),
        url: link(1000, "Cada banner necesita un título y un link que empiece con https://").refine(Boolean, "Cada banner necesita un título y un link que empiece con https://"),
        image_url: link(1000, "La imagen del banner tiene que ser un enlace que empiece con https://"),
        slot: z.enum(["top", "sidebar", "bottom"], "La ubicación del banner no es válida."),
        is_active: bool,
      }),
    )
    .max(30, "Se pueden cargar hasta 30 banners."),
  contactEmail: text("Correo de contacto", 200).refine((s) => !s || /^\S+@\S+\.\S+$/.test(s), "El correo de contacto no es válido."),
  adsTxt: raw("ads.txt", 20_000).transform((s) => s.replace(/\r\n?/g, "\n")),
  // Aceptan el código completo que da Google, pero solo se guarda el ID.
  adsense: z.object({ client: raw("ID de AdSense", 2000), slotTop: raw("Bloque superior", 2000), slotBottom: raw("Bloque inferior", 2000) }),
});

// ---------- Ejecución ----------

/** Exige sesión de admin, valida, ejecuta y refresca el sitio público. RLS vuelve a controlar en la base. Un texto devuelto por `run` es un error para mostrar. */
async function mutate<S extends z.ZodType>(schema: S, input: unknown, run: (db: Db, data: z.output<S>) => PromiseLike<DbResult | string> | string): Promise<Result> {
  const db = await adminClient();
  if (!db) return err("Tu sesión venció. Volvé a ingresar.");
  const parsed = schema.safeParse(input);
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Datos inválidos.");
  const result = await run(db, parsed.data);
  if (typeof result === "string") return err(result);
  if (result.error) {
    console.error("admin", result.error);
    if (result.error.code === "23505") return err("Ya existe un registro con ese identificador.");
    if (result.error.code === "23503") return err("No se puede eliminar: está en uso en una o más encuestas. Podés desactivarlo.");
    return err("No se pudo guardar. Probá de nuevo.");
  }
  updateTag(PUBLIC_TAG);
  return { ok: true };
}

// ---------- Encuestas de consultoras ----------

export type PollInput = {
  id: string | null;
  district_id: string;
  office_type: OfficeType;
  locality: string;
  title: string;
  pollster: string;
  publish_date: string;
  sample_size: string;
  margin_of_error: string;
  methodology: string;
  source_url: string;
  status: "draft" | "published";
  results: { candidate_id: string; custom_label: string; percentage: string }[];
};

export async function savePoll(input: PollInput): Promise<Result> {
  return mutate(PollSchema, input, (db, poll) => {
    const sample = poll.sample_size ? Number(poll.sample_size) : null;
    if (sample === 0) return "La cantidad de casos tiene que ser mayor que cero.";
    if (poll.office_type === "gobernador" && poll.district_id === "NAC") return "Una encuesta a gobernador necesita una provincia.";
    const results = poll.results.map((r) => ({
      candidate_id: r.candidate_id || null,
      custom_label: r.candidate_id ? null : r.custom_label || null,
      percentage: r.percentage,
    }));
    if (results.some((r) => !r.candidate_id && !r.custom_label)) return "Cada resultado necesita un candidato o un nombre.";
    const sum = results.reduce((a, r) => a + r.percentage, 0);
    if (sum > 101) return `Los porcentajes suman ${sum.toFixed(1)}%. Revisalos.`;
    return db.rpc("save_poll", {
      p_id: poll.id as string, // null crea una encuesta nueva
      p_poll: {
        district_id: poll.district_id,
        office_type: poll.office_type,
        locality: poll.locality || null,
        title: poll.title || null,
        pollster: poll.pollster,
        publish_date: poll.publish_date,
        sample_size: sample,
        margin_of_error: poll.margin_of_error || null,
        methodology: poll.methodology || null,
        source_url: poll.source_url || null,
        status: poll.status,
      },
      p_results: results,
    });
  });
}

export async function setPollStatus(pollId: string, newStatus: "draft" | "published") {
  return mutate(z.object({ id, status }), { id: pollId, status: newStatus }, (db, p) => db.from("polls").update({ status: p.status }).eq("id", p.id));
}

export async function deletePoll(pollId: string) {
  return mutate(id, pollId, (db, v) => db.from("polls").delete().eq("id", v));
}

// ---------- Encuestas de la comunidad ----------

type ScheduleInput = { badge_label: string; starts_at: string; ends_at: string };

/** Las fechas llegan como texto en hora argentina y se guardan en UTC. */
function parseSchedule(input: ScheduleInput) {
  const starts_at = input.starts_at ? fromArgentinaInput(input.starts_at) : null;
  const ends_at = input.ends_at ? fromArgentinaInput(input.ends_at) : null;
  if (input.starts_at && !starts_at) return "La fecha de apertura no es válida.";
  if (input.ends_at && !ends_at) return "La fecha de cierre no es válida.";
  if (starts_at && ends_at && ends_at <= starts_at) return "El cierre tiene que ser posterior a la apertura.";
  return { badge_label: input.badge_label.toUpperCase() || null, starts_at, ends_at };
}

export async function updateCommunitySchedule(pollId: string, input: ScheduleInput): Promise<Result> {
  return mutate(z.object({ id, schedule: z.object(schedule) }), { id: pollId, schedule: input }, (db, v) => {
    const row = parseSchedule(v.schedule);
    return typeof row === "string" ? row : db.from("community_polls").update(row).eq("id", v.id);
  });
}

export type CommunityContentInput = {
  id: string;
  question: string;
  description: string;
  badge_label: string;
  options: { id: string; label: string; color_hex: string }[];
};

/** Corrige textos y colores. Cada opción conserva su id, así que los votos no se tocan. El slug tampoco cambia: los links compartidos siguen andando. */
export async function updateCommunityContent(input: CommunityContentInput): Promise<Result> {
  return mutate(CommunityContentSchema, input, (db, poll) => {
    if (new Set(poll.options.map((o) => o.label.toLowerCase())).size !== poll.options.length) return "Hay opciones repetidas.";
    const save = async (): Promise<DbResult | string> => {
      const { data, error } = await db.from("community_options").select("id").eq("community_poll_id", poll.id);
      if (error) return { error };
      // Tienen que ser exactamente las opciones de esta encuesta: acá no se agregan, quitan ni mueven.
      const sent = new Set(poll.options.map((o) => o.id.toLowerCase()));
      if (!data.length || sent.size !== poll.options.length || sent.size !== data.length || data.some((o) => !sent.has(o.id))) return "La encuesta cambió o ya no existe. Recargá la página.";
      // Un solo upsert guarda todas las opciones juntas y no incluye votes_count.
      const options = await db.from("community_options").upsert(poll.options.map((o) => ({ ...o, community_poll_id: poll.id })), { onConflict: "id" });
      if (options.error) return options;
      return db
        .from("community_polls")
        .update({ question: poll.question, description: poll.description || null, badge_label: poll.badge_label.toUpperCase() || null })
        .eq("id", poll.id);
    };
    return save();
  });
}

/** La misma pregunta se puede repetir en otra jornada: "pregunta", "pregunta-2", "pregunta-3"... */
async function freeSlug(db: Db, slug: string) {
  const { data, error } = await db.from("community_polls").select("slug").like("slug", `${slug}%`);
  const taken = new Set(data?.map((p) => p.slug));
  let free = slug;
  for (let n = 2; taken.has(free); n++) free = `${slug}-${n}`;
  return { free, error };
}

export async function createCommunityPoll(input: ScheduleInput & { question: string; description: string; options: { label: string; color_hex: string }[] }): Promise<Result> {
  return mutate(CommunitySchema, input, (db, poll) => {
    const slug = slugify(poll.question);
    if (!slug) return "Escribí la pregunta.";
    const options = poll.options.filter((o) => o.label);
    if (options.length < 2) return "Cargá al menos dos opciones.";
    if (new Set(options.map((o) => o.label.toLowerCase())).size !== options.length) return "Hay opciones repetidas.";
    const window = parseSchedule(poll);
    if (typeof window === "string") return window;
    if (window.ends_at && Date.parse(window.ends_at) <= Date.now()) return "El cierre ya pasó. Elegí una fecha futura.";
    const create = async (): Promise<DbResult> => {
      const { free, error } = await freeSlug(db, slug);
      if (error) return { error };
      return db.rpc("create_community_poll", {
        p_slug: free,
        p_question: poll.question,
        p_description: poll.description,
        p_options: options,
        p_badge_label: window.badge_label ?? undefined,
        p_starts_at: window.starts_at ?? undefined,
        p_ends_at: window.ends_at ?? undefined,
      });
    };
    return create();
  });
}

export type ExternalPollInput = {
  question: string;
  source: string;
  url: string;
  badge_label: string;
  total_votes: string;
  /** Hora argentina, en el pasado. */
  ends_at: string;
  options: { label: string; color_hex: string; percentage: string }[];
};

/** Publica el resultado final de una encuesta hecha en nuestras redes. Nace cerrada: no recibe votos. */
export async function importExternalPoll(input: ExternalPollInput): Promise<Result> {
  return mutate(ExternalSchema, input, (db, poll) => {
    const slug = slugify(poll.question);
    if (!slug) return "Escribí la pregunta.";
    if (new Set(poll.options.map((o) => o.label.toLowerCase())).size !== poll.options.length) return "Hay opciones repetidas.";
    const ends_at = fromArgentinaInput(poll.ends_at);
    if (!ends_at) return "Falta la fecha de cierre o no es válida.";
    if (Date.parse(ends_at) > Date.now()) return "La fecha de cierre tiene que estar en el pasado.";
    // Cada red redondea a su manera (Instagram, a enteros): se acepta hasta medio punto de diferencia por opción.
    const sum = poll.options.reduce((a, o) => a + o.percentage, 0);
    if (Math.abs(sum - 100) > Math.max(1, poll.options.length / 2)) return `Los porcentajes suman ${sum.toFixed(1)}%. Revisalos.`;
    const create = async (): Promise<DbResult> => {
      const { free, error } = await freeSlug(db, slug);
      if (error) return { error };
      return db.rpc("import_external_poll", {
        p_slug: free,
        p_question: poll.question,
        p_description: "",
        p_badge_label: poll.badge_label.toUpperCase(),
        p_ends_at: ends_at,
        p_source: poll.source,
        p_url: poll.url,
        p_total_votes: poll.total_votes,
        p_options: poll.options,
      });
    };
    return create();
  });
}

export async function setCommunityActive(pollId: string, is_active: boolean) {
  return mutate(z.object({ id, is_active: bool }), { id: pollId, is_active }, (db, v) => db.from("community_polls").update({ is_active: v.is_active }).eq("id", v.id));
}

/** null: ninguna destacada. La función de la base lo acepta, aunque los tipos generados no lo digan. */
export async function setFeatured(pollId: string | null) {
  return mutate(id.nullable(), pollId, (db, v) => db.rpc("set_featured_poll", { p_id: v as string }));
}

export async function deleteCommunityPoll(pollId: string) {
  return mutate(id, pollId, (db, v) => db.from("community_polls").delete().eq("id", v));
}

// ---------- Candidatos ----------

export async function saveCandidate(input: { id: string | null; name: string; party_coalition: string; color_hex: string; display_order: number; is_active: boolean }): Promise<Result> {
  return mutate(CandidateSchema, input, (db, { id: candidateId, ...fields }) => {
    const row = { ...fields, party_coalition: fields.party_coalition || null };
    return candidateId ? db.from("candidates").update(row).eq("id", candidateId) : db.from("candidates").insert(row);
  });
}

export async function deleteCandidate(candidateId: string) {
  return mutate(id, candidateId, (db, v) => db.from("candidates").delete().eq("id", v));
}

// ---------- Banners y links ----------

export async function saveSettings(input: SiteSettings): Promise<Result> {
  return mutate(SettingsSchema, input, (db, s) => {
    const badLine = invalidAdsTxtLine(s.adsTxt);
    if (badLine) return `Revisá esta línea de ads.txt: "${badLine.slice(0, 120)}". Tiene que ser como: google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0`;
    const adsense = { client: parseAdClient(s.adsense.client) ?? "", slotTop: parseAdSlot(s.adsense.slotTop) ?? "", slotBottom: parseAdSlot(s.adsense.slotBottom) ?? "" };
    if (s.adsense.client && !adsense.client) return "El ID de AdSense no es válido. Tiene que ser ca-pub- seguido de 16 números.";
    if ((s.adsense.slotTop && !adsense.slotTop) || (s.adsense.slotBottom && !adsense.slotBottom)) return "El ID de un bloque de anuncios no es válido. Es el número que figura como data-ad-slot.";
    return db.from("site_settings").upsert([
      { key: "ads_txt", value: s.adsTxt },
      { key: "adsense", value: adsense },
      { key: "banners", value: s.banners },
      { key: "donations", value: s.donations },
      { key: "contact", value: { email: s.contactEmail } },
    ]);
  });
}
