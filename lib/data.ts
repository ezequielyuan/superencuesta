import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { NO_ADSENSE } from "./adsense";
import { publicClient } from "./supabase/public";
import type { Database } from "./database.types";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AdSense, Banner, CommunityPoll, Donations, Poll, SiteSettings } from "./types";

/** Tag único de todo el contenido público: el admin lo invalida al guardar. */
export const PUBLIC_TAG = "public-content";

type Client = SupabaseClient<Database>;

export async function fetchPolls(db: Client): Promise<Poll[]> {
  const { data, error } = await db
    .from("polls")
    .select(
      "id,district_id,title,pollster,publish_date,sample_size,margin_of_error,methodology,source_url,status,created_at,poll_results(candidate_id,custom_label,percentage,candidates(name,party_coalition,color_hex))",
    )
    .order("publish_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`polls: ${error.message}`);
  return data.map(({ poll_results, ...p }) => ({
    ...p,
    results: poll_results.map((r) => ({
      candidate_id: r.candidate_id,
      custom_label: r.custom_label,
      label: r.custom_label ?? r.candidates?.name ?? "Sin nombre",
      party: r.candidates?.party_coalition ?? null,
      color: r.candidates?.color_hex ?? "#94A3B8",
      percentage: Number(r.percentage),
    })),
  }));
}

export async function fetchCommunityPolls(db: Client): Promise<CommunityPoll[]> {
  const { data, error } = await db
    .from("community_polls")
    .select("id,slug,question,description,is_featured,is_active,badge_label,starts_at,ends_at,created_at,community_options!community_options_community_poll_id_fkey(id,label,color_hex,display_order)")
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`community_polls: ${error.message}`);
  return data.map(({ community_options, ...p }) => ({
    ...p,
    options: community_options
      .sort((a, b) => a.display_order - b.display_order)
      .map((o) => ({ id: o.id, label: o.label, color: o.color_hex })),
  }));
}

export async function fetchSettings(db: Client): Promise<SiteSettings> {
  const { data, error } = await db.from("site_settings").select("key,value");
  if (error) throw new Error(`site_settings: ${error.message}`);
  const map = Object.fromEntries(data.map((r) => [r.key, r.value])) as Record<string, unknown>;
  return {
    banners: (map.banners as Banner[] | undefined) ?? [],
    donations: { cafecito: "", mercadopago: "", ceneka: "", ...(map.donations as Partial<Donations> | undefined) },
    contactEmail: (map.contact as { email?: string } | undefined)?.email ?? "",
    adsTxt: typeof map.ads_txt === "string" ? map.ads_txt : "",
    adsense: { ...NO_ADSENSE, ...(map.adsense as Partial<AdSense> | undefined) },
  };
}

export async function getPolls() {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_TAG);
  return fetchPolls(publicClient());
}

/** Encuestas activas y la hora en que se leyeron, que usan las tarjetas hasta que arranca el reloj del navegador. */
export async function getCommunityFeed() {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_TAG);
  return { polls: await fetchCommunityPolls(publicClient()), at: Date.now() };
}

/** Las 24 provincias según la tabla `districts`, para el sitemap. */
export async function getProvinceSlugs() {
  "use cache";
  cacheLife("days");
  cacheTag(PUBLIC_TAG);
  const { data, error } = await publicClient().from("districts").select("id,slug").not("id", "in", "(NAC,EXT)").order("name");
  if (error) throw new Error(`districts: ${error.message}`);
  return data;
}

export async function getSettings() {
  "use cache";
  cacheLife("minutes");
  cacheTag(PUBLIC_TAG);
  return fetchSettings(publicClient());
}
