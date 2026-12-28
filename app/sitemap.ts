import type { MetadataRoute } from "next";
import { getCommunityFeed } from "@/lib/data";
import { PROVINCES } from "@/lib/districts";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { polls } = await getCommunityFeed();
  return ["", "/encuestas", "/legal", ...polls.map((p) => `/encuestas/${p.slug}`), ...PROVINCES.map((p) => `/provincia/${p.slug}`)].map((path) => ({ url: `${SITE_URL}${path}` }));
}
