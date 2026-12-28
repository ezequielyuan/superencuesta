"use server";

import { updateTag } from "next/cache";
import { PUBLIC_TAG } from "@/lib/data";
import { invalidAdsTxtLine, parseAdClient, parseAdSlot } from "@/lib/adsense";
import { DISTRICT_BY_ID } from "@/lib/districts";
import { isHttpUrl, slugify } from "@/lib/format";
import { fromArgentinaInput } from "@/lib/poll-schedule";
import { adminClient } from "@/lib/supabase/server";
import type { SiteSettings } from "@/lib/types";

export type Result = { ok: true } | { ok: false; error: string };
type Db = NonNullable<Awaited<ReturnType<typeof adminClient>>>;

const HEX = /^#[0-9a-f]{6}$/i;
const err = (error: string): Result => ({ ok: false, error });
const text = (v: unknown, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Exige sesión de admin, ejecuta y refresca el sitio público. RLS vuelve a controlar en la base. */
async function mutate(run: (db: Db) => PromiseLike<{ error: { message: string; code?: string } | null }>): Promise<Result> {
  const db = await adminClient();
  if (!db) return err("Tu sesión venció. Volvé a ingresar.");
  const { error } = await run(db);
  if (error) {
    console.error("admin", error);
    if (error.code === "23505") return err("Ya existe un registro con ese identificador.");
    if (error.code === "23503") return err("No se puede eliminar: está en uso en una o más encuestas. Podés desactivarlo.");
    return err("No se pudo guardar. Probá de nuevo.");
  }
  updateTag(PUBLIC_TAG);
  return { ok: true };
}

// ---------- Encuestas de consultoras ----------

export type PollInput = {
  id: string | null;
  district_id: string;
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
  if (!DISTRICT_BY_ID[input.district_id] || input.district_id === "EXT") return err("Elegí un distrito.");
  if (!text(input.pollster)) return err("Falta la consultora.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.publish_date)) return err("Falta la fecha.");
  const sample = input.sample_size ? Number(input.sample_size) : null;
  if (sample !== null && (!Number.isInteger(sample) || sample <= 0)) return err("La cantidad de casos tiene que ser un número entero.");
  const source = text(input.source_url, 1000);
  if (source && !isHttpUrl(source)) return err("La fuente tiene que ser un enlace que empiece con https://");

  const results = input.results.map((r) => ({
    candidate_id: r.candidate_id || null,
    custom_label: r.candidate_id ? null : text(r.custom_label, 80) || null,
    percentage: r.percentage.trim() === "" ? NaN : Number(r.percentage.replace(",", ".")),
  }));
  if (!results.length) return err("Cargá al menos un resultado.");
  if (results.some((r) => !r.candidate_id && !r.custom_label)) return err("Cada resultado necesita un candidato o un nombre.");
  if (results.some((r) => !(r.percentage >= 0 && r.percentage <= 100))) return err("Los porcentajes van de 0 a 100.");
  const sum = results.reduce((a, r) => a + r.percentage, 0);
  if (sum > 101) return err(`Los porcentajes suman ${sum.toFixed(1)}%. Revisalos.`);

  return mutate((db) =>
    db.rpc("save_poll", {
      p_id: input.id as string, // null crea una encuesta nueva
      p_poll: {
        district_id: input.district_id,
        title: text(input.title, 200) || null,
        pollster: text(input.pollster, 120),
        publish_date: input.publish_date,
        sample_size: sample,
        margin_of_error: text(input.margin_of_error, 60) || null,
        methodology: text(input.methodology, 1000) || null,
        source_url: source || null,
        status: input.status === "published" ? "published" : "draft",
      },
      p_results: results,
    }),
  );
}

export async function setPollStatus(id: string, status: "draft" | "published") {
  return mutate((db) => db.from("polls").update({ status: status === "published" ? "published" : "draft" }).eq("id", id));
}

export async function deletePoll(id: string) {
  return mutate((db) => db.from("polls").delete().eq("id", id));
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
  return { badge_label: text(input.badge_label, 40).toUpperCase() || null, starts_at, ends_at };
}

export async function updateCommunitySchedule(id: string, input: ScheduleInput): Promise<Result> {
  const schedule = parseSchedule(input);
  if (typeof schedule === "string") return err(schedule);
  return mutate((db) => db.from("community_polls").update(schedule).eq("id", id));
}

export async function createCommunityPoll(input: ScheduleInput & { question: string; description: string; options: { label: string; color_hex: string }[] }): Promise<Result> {
  const question = text(input.question, 200);
  const slug = slugify(question);
  if (!slug) return err("Escribí la pregunta.");
  const options = input.options.map((o) => ({ label: text(o.label, 80), color_hex: o.color_hex })).filter((o) => o.label);
  if (options.length < 2) return err("Cargá al menos dos opciones.");
  if (new Set(options.map((o) => o.label.toLowerCase())).size !== options.length) return err("Hay opciones repetidas.");
  if (options.some((o) => !HEX.test(o.color_hex))) return err("Hay un color inválido.");
  const schedule = parseSchedule(input);
  if (typeof schedule === "string") return err(schedule);
  if (schedule.ends_at && Date.parse(schedule.ends_at) <= Date.now()) return err("El cierre ya pasó. Elegí una fecha futura.");
  return mutate(async (db) => {
    // La misma pregunta se puede repetir en otra jornada: "pregunta", "pregunta-2", "pregunta-3"...
    const { data, error } = await db.from("community_polls").select("slug").like("slug", `${slug}%`);
    if (error) return { error };
    const taken = new Set(data.map((p) => p.slug));
    let free = slug;
    for (let n = 2; taken.has(free); n++) free = `${slug}-${n}`;
    return db.rpc("create_community_poll", {
      p_slug: free,
      p_question: question,
      p_description: text(input.description),
      p_options: options,
      p_badge_label: schedule.badge_label ?? undefined,
      p_starts_at: schedule.starts_at ?? undefined,
      p_ends_at: schedule.ends_at ?? undefined,
    });
  });
}

export async function setCommunityActive(id: string, is_active: boolean) {
  return mutate((db) => db.from("community_polls").update({ is_active: !!is_active }).eq("id", id));
}

export async function setFeatured(id: string) {
  return mutate((db) => db.rpc("set_featured_poll", { p_id: id }));
}

export async function deleteCommunityPoll(id: string) {
  return mutate((db) => db.from("community_polls").delete().eq("id", id));
}

// ---------- Candidatos ----------

export async function saveCandidate(input: { id: string | null; name: string; party_coalition: string; color_hex: string; display_order: number; is_active: boolean }): Promise<Result> {
  const row = {
    name: text(input.name, 80),
    party_coalition: text(input.party_coalition, 80) || null,
    color_hex: input.color_hex,
    display_order: Math.trunc(Number(input.display_order)) || 0,
    is_active: !!input.is_active,
  };
  if (!row.name) return err("Falta el nombre.");
  if (!HEX.test(row.color_hex)) return err("El color no es válido.");
  return mutate((db) => (input.id ? db.from("candidates").update(row).eq("id", input.id) : db.from("candidates").insert(row)));
}

export async function deleteCandidate(id: string) {
  return mutate((db) => db.from("candidates").delete().eq("id", id));
}

// ---------- Banners y links ----------

export async function saveSettings(input: SiteSettings): Promise<Result> {
  const donations = {
    cafecito: text(input.donations.cafecito, 500),
    mercadopago: text(input.donations.mercadopago, 500),
    ceneka: text(input.donations.ceneka, 500),
  };
  if (Object.values(donations).some((u) => u && !isHttpUrl(u))) return err("Los links de donación tienen que empezar con https://");
  const banners = input.banners.map((b) => ({
    id: text(b.id, 64),
    kind: b.kind === "youtube" ? "youtube" : "sponsor",
    title: text(b.title, 120),
    url: text(b.url, 1000),
    image_url: text(b.image_url, 1000),
    slot: ["top", "sidebar", "bottom"].includes(b.slot) ? b.slot : "sidebar",
    is_active: !!b.is_active,
  }));
  if (banners.some((b) => !b.title || !isHttpUrl(b.url))) return err("Cada banner necesita un título y un link que empiece con https://");
  if (banners.some((b) => b.image_url && !isHttpUrl(b.image_url))) return err("La imagen del banner tiene que ser un enlace que empiece con https://");
  const email = text(input.contactEmail, 200);
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return err("El correo de contacto no es válido.");
  const adsTxt = text(input.adsTxt, 20_000).replace(/\r\n?/g, "\n");
  const badLine = invalidAdsTxtLine(adsTxt);
  if (badLine) return err(`Revisá esta línea de ads.txt: "${badLine.slice(0, 120)}". Tiene que ser como: google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0`);
  const raw = { client: text(input.adsense?.client, 2000), slotTop: text(input.adsense?.slotTop, 2000), slotBottom: text(input.adsense?.slotBottom, 2000) };
  const adsense = { client: parseAdClient(raw.client) ?? "", slotTop: parseAdSlot(raw.slotTop) ?? "", slotBottom: parseAdSlot(raw.slotBottom) ?? "" };
  if (raw.client && !adsense.client) return err("El ID de AdSense no es válido. Tiene que ser ca-pub- seguido de 16 números.");
  if ((raw.slotTop && !adsense.slotTop) || (raw.slotBottom && !adsense.slotBottom)) return err("El ID de un bloque de anuncios no es válido. Es el número que figura como data-ad-slot.");
  return mutate((db) =>
    db.from("site_settings").upsert([
      { key: "ads_txt", value: adsTxt },
      { key: "adsense", value: adsense },
      { key: "banners", value: banners },
      { key: "donations", value: donations },
      { key: "contact", value: { email } },
    ]),
  );
}
