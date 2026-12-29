export const OFFICE_TYPES = ["presidente", "gobernador"] as const;
export type OfficeType = (typeof OFFICE_TYPES)[number];

export const asOffice = (s: string): OfficeType => (s === "gobernador" ? "gobernador" : "presidente");

/** Nombre del cargo. La Ciudad de Buenos Aires elige Jefe de Gobierno. */
export const officeName = (office: OfficeType, district?: string) =>
  office === "presidente" ? "Presidente" : district === "CABA" ? "Jefe de Gobierno" : "Gobernador";

// Tonos que se distinguen entre sí, del amarillo de selección y del gris de "sin datos", en tema claro y oscuro.
const PALETTE = ["#E4572E", "#2A9D8F", "#8E5BD0", "#3B82F6", "#D6457F", "#65A30D", "#B7791F", "#0891B2", "#C084FC", "#A8553A"];
const NEUTRAL_COLOR = "#94A3B8";
const NEUTRAL = /^(otr[oa]s?\b|ning|blanco|voto en blanco|votos? (blanco|nulo)|en blanco|nulo|ns|no (sabe|contesta|vot|defin)|indecis|prefiere no)/i;

/**
 * Los candidatos a gobernador casi nunca están en la tabla `candidates`, así que no tienen color propio.
 * Sale del nombre, salteando los que ya están en `used`.
 */
export function labelColor(label: string, used: Set<string>) {
  const key = label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  if (NEUTRAL.test(key)) return NEUTRAL_COLOR;
  let hash = 0;
  for (const c of key) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  for (let i = 0; i < PALETTE.length; i++) {
    const color = PALETTE[(hash + i) % PALETTE.length];
    if (!used.has(color)) {
      used.add(color);
      return color;
    }
  }
  return NEUTRAL_COLOR;
}

/** Un color para cada líder, sin repetir entre provincias mientras alcance la paleta: así se distinguen en el mapa. */
export function leaderColors(labels: string[]) {
  const colors = new Map<string, string>();
  let used = new Set<string>();
  for (const label of labels) {
    if (colors.has(label)) continue;
    if (used.size >= PALETTE.length) used = new Set();
    colors.set(label, labelColor(label, used));
  }
  return colors;
}
