const DEFAULT_URL = "https://www.superencuesta.online";

/**
 * Dirección única del sitio para canonical, sitemap, datos estructurados y links compartidos, sin barra final.
 * El dominio sin www redirige al que lleva www, así que se normaliza para no publicar direcciones que redirigen.
 */
function normalize(raw: string | undefined) {
  const value = raw?.trim().replace(/\/+$/, "");
  if (!value) return DEFAULT_URL;
  const url = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  // Un localhost que quedó en las variables no puede salir publicado.
  if (process.env.NODE_ENV === "production" && /^https?:\/\/(localhost|127\.)/i.test(url)) return DEFAULT_URL;
  return url.replace(/^https?:\/\/(www\.)?superencuesta\.online$/i, DEFAULT_URL);
}

export const SITE_URL = normalize(process.env.NEXT_PUBLIC_SITE_URL);
