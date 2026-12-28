import { isIPv6 } from "node:net";
import { SITE_URL } from "./site";

// "Cubot" es una marca de celulares: no tiene que caer en el filtro de "bot".
const BOT_UA = /(?<!cu)bot|spider|crawl|headless|curl|wget|python|puppeteer|playwright|selenium|phantomjs|scrapy|axios|node-fetch|okhttp|go-http/i;

/** Todos los navegadores reales se identifican con "Mozilla/5.0 (...)". */
export const isBotUserAgent = (ua: string) => !/^Mozilla\/\d/.test(ua) || ua.length < 30 || BOT_UA.test(ua);

/**
 * El navegador siempre manda Origin en un POST; si falta, vale Referer. Tiene que ser NEXT_PUBLIC_SITE_URL
 * o el mismo host que atiende el pedido (localhost, vistas previas y otros dominios del proyecto).
 */
export function isOwnOrigin(h: Headers) {
  const host = URL.parse(h.get("origin") ?? h.get("referer") ?? "")?.host;
  return !!host && (host === h.get("host") || host === URL.parse(SITE_URL)?.host);
}

export const clientIp = (h: Headers) => h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";

/** En IPv6 cada conexión recibe un bloque /64 y puede rotar direcciones adentro: se cuenta el bloque entero. */
export function networkOf(ip: string) {
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1];
  if (v4) return v4;
  if (!isIPv6(ip)) return ip;
  const [head, tail] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return `${groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":")}::/64`;
}
