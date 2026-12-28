import type { MetadataRoute } from "next";
import { getCommunityFeed, getPolls, getProvinceSlugs } from "@/lib/data";
import { communityModified, latest } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { LEGAL_UPDATED } from "@/lib/legal";

/** `lastModified` sale de los datos. Si una página no tiene fecha conocida, no se inventa una. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ polls: community, at }, polls, provinces] = await Promise.all([getCommunityFeed(), getPolls(), getProvinceSlugs()]);
  const entry = (path: string, time: number | null) => ({ url: `${SITE_URL}${path}`, ...(time !== null && { lastModified: new Date(time) }) });

  const votes = community.map((p) => entry(`/encuestas/${p.slug}`, communityModified(p, at)));
  const newest = Math.max(latest(polls.map((p) => p.created_at)) ?? 0, ...community.map((p) => communityModified(p, at) ?? 0)) || null;
  return [
    entry("/", newest),
    entry("/encuestas", newest),
    entry("/legal", Date.parse(LEGAL_UPDATED)),
    ...provinces.map((d) => entry(`/provincia/${d.slug}`, latest(polls.filter((p) => p.district_id === d.id).map((p) => p.created_at)))),
    ...votes,
  ];
}
