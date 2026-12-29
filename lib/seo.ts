import type { Metadata } from "next";
import { fmtDate } from "./format";
import type { OfficeType } from "./office";
import { SITE_URL } from "./site";
import type { CommunityPoll, Poll } from "./types";

const IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "SuperEncuesta: encuestas presidenciales Argentina 2027" };

/** Metadatos de una página, con canonical y tarjetas sociales coherentes entre sí. `ownImage`: la ruta tiene su propio opengraph-image. */
export function pageMeta({ title, description, path, ownImage }: { title: string; description: string; path: string; ownImage?: boolean }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: "SuperEncuesta", locale: "es_AR", type: "website", ...(!ownImage && { images: [IMAGE] }) },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** La fecha más reciente de la lista, en ISO. */
export const latest = (dates: (string | null | undefined)[]) =>
  dates.filter((d): d is string => !!d).map((d) => Date.parse(d)).reduce<number | null>((a, b) => (a === null || b > a ? b : a), null);

/** Último cambio visible de una votación: su creación, la apertura o el cierre de urnas. */
export const communityModified = (p: CommunityPoll, now: number) =>
  latest([p.created_at, ...[p.starts_at, p.ends_at].filter((d) => d && Date.parse(d) <= now)]);

type Node = Record<string, unknown>;
const ORGANIZATION: Node = { "@type": "Organization", "@id": `${SITE_URL}/#organizacion`, name: "SuperEncuesta", url: SITE_URL };
export const graph = (...nodes: (Node | null)[]) => ({ "@context": "https://schema.org", "@graph": nodes.filter((n) => n !== null) });

export const websiteLd = (): Node => ({
  "@type": "WebSite",
  "@id": `${SITE_URL}/#sitio`,
  name: "SuperEncuesta",
  url: SITE_URL,
  inLanguage: "es-AR",
  description: "Monitor de encuestas presidenciales Argentina 2027 y votación de la comunidad.",
  publisher: ORGANIZATION,
});

/** Conjunto de encuestas de consultoras. null si todavía no hay ninguna: no se describen datos que no existen. */
export function datasetLd({ name, description, path, place, polls, office = "presidente" }: { name: string; description: string; path: string; place: string; polls: Poll[]; office?: OfficeType }): Node | null {
  if (!polls.length) return null;
  const days = polls.map((p) => p.publish_date).sort();
  return {
    "@type": "Dataset",
    "@id": `${SITE_URL}${path}#datos${office === "gobernador" ? "-gobernador" : ""}`,
    name,
    description,
    url: `${SITE_URL}${path}`,
    inLanguage: "es-AR",
    isAccessibleForFree: true,
    creator: ORGANIZATION,
    usageInfo: `${SITE_URL}/legal#terminos`,
    keywords: [office === "gobernador" ? "encuestas a gobernador 2027" : "encuestas presidenciales 2027", "elecciones Argentina 2027", "intención de voto", place],
    temporalCoverage: `${days[0]}/${days[days.length - 1]}`,
    spatialCoverage: { "@type": "Place", name: place },
    dateModified: new Date(latest(polls.map((p) => p.created_at))!).toISOString(),
    variableMeasured: { "@type": "PropertyValue", name: `Intención de voto a ${office === "gobernador" ? "Gobernador o Jefe de Gobierno" : "Presidente"}`, unitText: "%" },
    citation: [...new Set(polls.map((p) => `${p.pollster}, ${fmtDate(p.publish_date)}`))],
  };
}

export const questionLd = (p: CommunityPoll): Node => ({
  "@type": "Question",
  "@id": `${SITE_URL}/encuestas/${p.slug}#pregunta`,
  name: p.question,
  text: p.description || p.question,
  url: `${SITE_URL}/encuestas/${p.slug}`,
  inLanguage: "es-AR",
  dateCreated: p.created_at,
  author: ORGANIZATION,
  answerCount: p.options.length,
  suggestedAnswer: p.options.map((o) => ({ "@type": "Answer", text: o.label })),
});

export type Crumb = { name: string; path: string };
export const breadcrumbLd = (crumbs: Crumb[]): Node => ({
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: `${SITE_URL}${c.path}` })),
});
