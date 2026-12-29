import "server-only";
import { isIP } from "node:net";

const FEED_QUERIES = [
  "encuesta presidencial 2027 argentina",
  "encuesta intencion de voto 2027 milei kicillof",
  "encuesta electoral provincia buenos aires cordoba 2027",
  "encuesta intención de voto argentina consultora",
  // Presidenciales medidas en provincias o ciudades
  'encuesta presidente 2027 cordoba OR "santa fe" OR mendoza OR caba OR tucuman',
  'encuesta presidente 2027 salta OR "entre rios" OR neuquen OR chaco OR misiones',
  "encuesta milei 2027 conurbano OR rosario OR \"ciudad de cordoba\"",
  // Gobernador y jefe de gobierno
  '"encuesta" gobernador 2027 argentina',
  '"encuesta" "jefe de gobierno" 2027',
  'encuesta gobernacion 2027 cordoba OR "santa fe" OR mendoza OR tucuman OR "buenos aires"',
  "encuesta gobernador provincia intención de voto candidatos 2027",
];
const LOCALE = "hl=es-419&gl=AR&ceid=AR:es-419";
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_HTML_BYTES = 3_000_000;
const MAX_TEXT = 16_000;
const HEADERS = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
  "accept-language": "es-AR,es;q=0.9",
};

export type NewsItem = { id: string; title: string; outlet: string; description: string; published: Date };

const get = (url: string, init?: RequestInit) =>
  fetch(url, { ...init, headers: { ...HEADERS, ...init?.headers }, signal: AbortSignal.timeout(12_000), cache: "no-store" });

/** Solo sitios públicos: un enlace o una redirección no puede apuntar a una IP ni a un servicio interno. */
function assertPublicUrl(raw: string) {
  const url = new URL(raw);
  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!/^https?:$/.test(url.protocol) || isIP(host) || !host.includes(".") || /\.(local|localhost|internal|lan)$/i.test(host)) throw new Error("Enlace inválido");
  return url;
}

/** Como `get`, pero controla cada redirección antes de seguirla: un medio no puede desviar el pedido a una dirección interna. */
async function getPublic(raw: string): Promise<Response> {
  let url = assertPublicUrl(raw);
  for (let hop = 0; hop < 8; hop++) {
    const res = await get(url.href, { redirect: "manual" });
    const next = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
    if (!next) return res;
    url = assertPublicUrl(new URL(next, url).href);
  }
  throw new Error("El enlace redirige demasiadas veces");
}

/** Saca el ancla y los parámetros de seguimiento: la misma nota queda siempre con el mismo enlace. */
export function cleanUrl(raw: string): string {
  const url = assertPublicUrl(raw);
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid|gclid|outputType)/i.test(key)) url.searchParams.delete(key);
  return url.toString();
}

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú",
  ntilde: "ñ", uuml: "ü", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ", ldquo: "“", rdquo: "”", plusmn: "±",
};
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, e: string) => {
    if (e[0] !== "#") return ENTITIES[e] ?? all;
    const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : " ";
  });

const toText = (html: string) =>
  decode(html.replace(/<(script|style|noscript|svg|nav|footer|form|iframe)\b[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<\/(p|div|li|h\d|tr|td|th)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " "))
    .replace(/[^\S\n]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();

function parseFeed(xml: string): NewsItem[] {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].flatMap(([, item]) => {
    const tag = (name: string) => decode(item.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? "").trim();
    const id = tag("link").match(/\/articles\/([\w-]+)/)?.[1];
    const published = new Date(tag("pubDate"));
    if (!id || Number.isNaN(published.getTime())) return [];
    const outlet = tag("source");
    const title = tag("title");
    return [{
      id, outlet, published, description: toText(tag("description")),
      title: outlet && title.endsWith(` - ${outlet}`) ? title.slice(0, -outlet.length - 3) : title,
    }];
  });
}

/** Notas de los últimos 7 días, sin repetidas y de la más nueva a la más vieja. */
export async function fetchNews(): Promise<NewsItem[]> {
  const feeds = await Promise.allSettled(
    FEED_QUERIES.map(async (q) => {
      const res = await get(`https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:7d`)}&${LOCALE}`);
      if (!res.ok) throw new Error(`Google News respondió ${res.status}`);
      return parseFeed(await res.text());
    }),
  );
  const ok = feeds.filter((f) => f.status === "fulfilled");
  if (!ok.length) throw new Error("No se pudo leer Google News", { cause: (feeds[0] as PromiseRejectedResult).reason });
  const since = Date.now() - 7 * DAY_MS;
  const byId = new Map(ok.flatMap((f) => f.value).filter((n) => n.published.getTime() >= since).map((n) => [n.id, n]));
  return [...byId.values()].sort((a, b) => b.published.getTime() - a.published.getTime());
}

/**
 * Google News entrega enlaces propios. Este paso obtiene la URL del medio con el mismo pedido que hace su página.
 * No es una API documentada: si cambia, la nota se cuenta como fallida y se reintenta en la próxima corrida.
 */
export async function resolveUrl(id: string): Promise<string> {
  const page = await (await get(`https://news.google.com/rss/articles/${id}?${LOCALE}`)).text();
  const signature = page.match(/data-n-a-sg="([^"]+)"/)?.[1];
  const timestamp = page.match(/data-n-a-ts="([^"]+)"/)?.[1];
  if (!signature || !timestamp) throw new Error("Google News no entregó la firma del enlace");
  const inner = JSON.stringify([
    "garturlreq",
    [["X", "X", ["X", "X"], null, null, 1, 1, "US:en", null, 1, null, null, null, null, null, 0, 1], "X", "X", 1, [1, 1, 1], 1, 1, null, 0, 0, null, 0],
    id, Number(timestamp), signature,
  ]);
  const res = await get("https://news.google.com/_/DotsSplashUi/data/batchexecute", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body: `f.req=${encodeURIComponent(JSON.stringify([[["Fbv4je", inner]]]))}`,
  });
  const rows = JSON.parse((await res.text()).split("\n\n")[1]) as [string, string, string][];
  return cleanUrl((JSON.parse(rows[0][2]) as string[])[1]);
}

/** Título, texto principal y fecha de publicación de la nota (null si la página no la informa). */
export async function readArticle(url: string): Promise<{ title: string; text: string; published: Date | null }> {
  const res = await getPublic(url);
  if (!res.ok) throw new Error(`El medio respondió ${res.status}`);
  if (!res.headers.get("content-type")?.includes("html")) throw new Error("El enlace no es una página");
  const buffer = await res.arrayBuffer();
  if (buffer.byteLength > MAX_HTML_BYTES) throw new Error("La página es demasiado grande");
  const charset = res.headers.get("content-type")?.match(/charset=["']?([\w-]+)/i)?.[1] ?? "utf-8";
  const html = new TextDecoder(charset).decode(buffer);

  // Se queda con la versión más completa: el <article>/<main> o el cuerpo publicado como datos estructurados.
  const start = html.search(/<article\b/i);
  const end = html.toLowerCase().lastIndexOf("</article>");
  const visible = toText(start >= 0 && end > start ? html.slice(start, end) : (html.match(/<body[\s\S]*<\/body>/i)?.[0] ?? html));
  const raw = html.match(/"articleBody"\s*:\s*("(?:[^"\\]|\\.)*")/)?.[1];
  let structured = "";
  try {
    if (raw) structured = toText(JSON.parse(raw) as string);
  } catch {
    // JSON-LD mal formado: alcanza con el texto visible.
  }
  const description = decode(html.match(/<meta[^>]+(?:name|property)="(?:og:)?description"[^>]+content="([^"]*)"/i)?.[1] ?? "");
  // Algunos medios pierden la coma decimal en los datos estructurados ("29,6%" pasa a "296%"): ahí vale solo lo visible.
  const broken = (structured.match(/\d[\d.,]*(?=\s?%)/g) ?? []).some((n) => /^\d{3,}$/.test(n) && Number(n) > 100);
  const body = (structured.match(/\d\s?%/g)?.length ?? 0) >= (visible.match(/\d\s?%/g)?.length ?? 0) && structured && !broken ? structured : visible;
  const title = toText(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").slice(0, 300);
  const stamp = html.match(/<meta[^>]+property="article:published_time"[^>]+content="([^"]+)"/i)?.[1] ?? html.match(/"datePublished"\s*:\s*"([^"]+)"/)?.[1];
  const published = stamp ? new Date(stamp) : null;
  return { title, text: `${description}\n${body}`.trim().slice(0, MAX_TEXT), published: published && !Number.isNaN(published.getTime()) ? published : null };
}
