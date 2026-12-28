import type { AdSense } from "./types";

/** Acepta el ID ("ca-pub-…" o "pub-…") o el script completo que da Google, y se queda solo con el ID. null si no hay uno válido. */
export function parseAdClient(value: string): string | null {
  const id = value.match(/pub-(\d{16})(?!\d)/)?.[1];
  return id ? `ca-pub-${id}` : null;
}

/** Acepta el número del bloque o el código completo del anuncio. */
export function parseAdSlot(value: string): string | null {
  return value.match(/data-ad-slot="(\d+)"/)?.[1] ?? value.trim().match(/^\d{6,20}$/)?.[0] ?? null;
}

/** Primera línea inválida de un ads.txt, o null si está bien. Formato: dominio, cuenta, DIRECT o RESELLER[, certificación]. */
export function invalidAdsTxtLine(content: string): string | null {
  for (const raw of content.split("\n")) {
    const line = raw.split("#")[0].trim();
    if (!line || /^(contact|subdomain|ownerdomain|managerdomain|inventorypartnerdomain)\s*=\s*\S+/i.test(line)) continue;
    const [domain, account, relation, ...rest] = line.split(",").map((s) => s.trim());
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(domain) || !account || !/^(DIRECT|RESELLER)$/i.test(relation ?? "") || rest.length > 1) return raw.trim();
  }
  return null;
}

export const NO_ADSENSE: AdSense = { client: "", slotTop: "", slotBottom: "" };
