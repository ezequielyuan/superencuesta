import type { Tables } from "./database.types";
import type { OfficeType } from "./office";

export type Candidate = Tables<"candidates">;

export type PollResult = {
  candidate_id: string | null;
  custom_label: string | null;
  label: string;
  party: string | null;
  color: string;
  percentage: number;
};

export type Poll = Omit<Tables<"polls">, "category" | "office_type"> & { office_type: OfficeType; results: PollResult[] };

/** `pct` es el porcentaje publicado por la red; null en las votaciones del sitio. */
export type CommunityOption = { id: string; label: string; color: string; pct: number | null };

export type CommunityPoll = Pick<
  Tables<"community_polls">,
  "id" | "slug" | "question" | "description" | "is_featured" | "is_active" | "badge_label" | "starts_at" | "ends_at" | "created_at" | "external_source" | "external_url" | "external_total_votes"
> & { options: CommunityOption[] };

export type VoteStat = Pick<Tables<"community_vote_stats">, "option_id" | "district_id" | "age_range" | "votes">;

export const AGE_RANGES = ["16-24", "25-34", "35-49", "50-64", "65+"] as const;
export type AgeRange = (typeof AGE_RANGES)[number];

export type BannerSlot = "top" | "sidebar" | "bottom";
export type Banner = {
  id: string;
  kind: "youtube" | "sponsor";
  title: string;
  url: string;
  image_url: string;
  slot: BannerSlot;
  is_active: boolean;
};
export type Donations = { cafecito: string; mercadopago: string; ceneka: string };
export type AdSense = { client: string; slotTop: string; slotBottom: string };
export type SiteSettings = { banners: Banner[]; donations: Donations; contactEmail: string; adsTxt: string; adsense: AdSense };

/** Una barra de resultados, venga de consultoras o de la comunidad. */
export type Bar = { key: string; label: string; sub?: string | null; color: string; pct: number };

export type ShareData = {
  kicker: string;
  title: string;
  segment: string;
  /** Localidad de la muestra, si no abarca todo el distrito. */
  locality?: string | null;
  bars: Bar[];
  footnote: string;
  /** Placa de invitación: lista las opciones sin porcentajes. */
  optionsOnly?: boolean;
  fileName: string;
  /** Texto y link que acompañan a la placa al compartirla. */
  text: string;
  url: string;
};
