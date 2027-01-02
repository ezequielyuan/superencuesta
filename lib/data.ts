import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { NO_ADSENSE } from "./adsense";
import { asOffice, labelColor, leaderColors } from "./office";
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
      "id,district_id,office_type,locality,title,pollster,publish_date,sample_size,margin_of_error,methodology,source_url,status,created_at,poll_results(candidate_id,custom_label,percentage,candidates(name,party_coalition,color_hex))",
    )
    .order("publish_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`polls: ${error.message}`);
  const sorted = data.map((p) => ({ ...p, poll_results: [...p.poll_results].sort((a, b) => Number(b.percentage) - Number(a.percentage)) }));
  const leaders = leaderColors(sorted.flatMap(({ office_type, poll_results: [top] }) => (office_type === "gobernador" && top?.custom_label ? [top.custom_label] : [])));
  return sorted.map(({ poll_results, ...p }) => {
    const office_type = asOffice(p.office_type);
    const used = new Set<string>();
    const freeColor = (label: string) => {
      const own = leaders.get(label);
      if (!own || used.has(own)) return labelColor(label, used);
      used.add(own);
      return own;
    };
    return {
      ...p,
      office_type,
      // De mayor a menor: el que lidera elige primero su color.
      results: poll_results.map((r) => {
        const label = r.custom_label ?? r.candidates?.name ?? "Sin nombre";
        return {
          candidate_id: r.candidate_id,
          custom_label: r.custom_label,
          label,
          party: r.candidates?.party_coalition ?? null,
          color: r.candidates?.color_hex ?? (office_type === "gobernador" ? freeColor(label) : "#94A3B8"),
          percentage: Number(r.percentage),
        };
      }),
    };
  });
}

export async function fetchCommunityPolls(db: Client): Promise<CommunityPoll[]> {
  const { data, error } = await db
    .from("community_polls")
    .select("id,slug,question,description,is_featured,is_active,badge_label,starts_at,ends_at,created_at,external_source,external_url,external_total_votes,community_options!community_options_community_poll_id_fkey(id,label,color_hex,external_percentage,display_order)")
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`community_polls: ${error.message}`);
  return data.map(({ community_options, ...p }) => ({
    ...p,
    options: community_options
      .sort((a, b) => a.display_order - b.display_order)
      .map((o) => ({ id: o.id, label: o.label, color: o.color_hex, pct: o.external_percentage === null ? null : Number(o.external_percentage) })),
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
  // Como "minutes", pero quien ya está navegando el sitio ve los cambios a los 30 segundos y no a los 5 minutos.
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });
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
