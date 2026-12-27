import type { MetadataRoute } from "next";
import { PROVINCES } from "@/lib/districts";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/encuestas", "/legal", ...PROVINCES.map((p) => `/provincia/${p.slug}`)].map((path) => ({ url: `${SITE_URL}${path}` }));
}
