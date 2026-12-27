/** Metadatos estáticos de distritos (mismos ids y slugs que la tabla `districts`). */
export type District = { id: string; name: string; slug: string; iso?: string };

export const DISTRICTS: District[] = [
  { id: "NAC", name: "Total Nacional", slug: "total-nacional" },
  { id: "CABA", name: "Ciudad de Buenos Aires", slug: "caba", iso: "C" },
  { id: "PBA", name: "Buenos Aires", slug: "buenos-aires", iso: "B" },
  { id: "CAT", name: "Catamarca", slug: "catamarca", iso: "K" },
  { id: "CHA", name: "Chaco", slug: "chaco", iso: "H" },
  { id: "CHU", name: "Chubut", slug: "chubut", iso: "U" },
  { id: "CBA", name: "Córdoba", slug: "cordoba", iso: "X" },
  { id: "COR", name: "Corrientes", slug: "corrientes", iso: "W" },
  { id: "ER", name: "Entre Ríos", slug: "entre-rios", iso: "E" },
  { id: "FOR", name: "Formosa", slug: "formosa", iso: "P" },
  { id: "JUJ", name: "Jujuy", slug: "jujuy", iso: "Y" },
  { id: "LP", name: "La Pampa", slug: "la-pampa", iso: "L" },
  { id: "LR", name: "La Rioja", slug: "la-rioja", iso: "F" },
  { id: "MZA", name: "Mendoza", slug: "mendoza", iso: "M" },
  { id: "MIS", name: "Misiones", slug: "misiones", iso: "N" },
  { id: "NQN", name: "Neuquén", slug: "neuquen", iso: "Q" },
  { id: "RN", name: "Río Negro", slug: "rio-negro", iso: "R" },
  { id: "SAL", name: "Salta", slug: "salta", iso: "A" },
  { id: "SJ", name: "San Juan", slug: "san-juan", iso: "J" },
  { id: "SL", name: "San Luis", slug: "san-luis", iso: "D" },
  { id: "SC", name: "Santa Cruz", slug: "santa-cruz", iso: "Z" },
  { id: "SFE", name: "Santa Fe", slug: "santa-fe", iso: "S" },
  { id: "SDE", name: "Santiago del Estero", slug: "santiago-del-estero", iso: "G" },
  { id: "TDF", name: "Tierra del Fuego e Islas Malvinas", slug: "tierra-del-fuego", iso: "V" },
  { id: "TUC", name: "Tucumán", slug: "tucuman", iso: "T" },
  { id: "EXT", name: "Exterior / Fuera de Argentina", slug: "exterior" },
];

export const DISTRICT_BY_ID: Record<string, District> = Object.fromEntries(DISTRICTS.map((d) => [d.id, d]));
/** Los 24 distritos electorales, los que tienen forma en el mapa. */
export const PROVINCES = DISTRICTS.filter((d) => d.iso);
/** Ubicaciones válidas para votar: provincias + exterior. */
export const VOTE_DISTRICTS = DISTRICTS.filter((d) => d.id !== "NAC");

export const districtName = (id: string) => DISTRICT_BY_ID[id]?.name ?? id;

/** Convierte país + región ISO 3166-2 (headers de Vercel) a nuestro district_id. */
export function districtFromGeo(country: string | null, region: string | null): string | null {
  if (!country) return null;
  if (country !== "AR") return "EXT";
  return PROVINCES.find((d) => d.iso === region)?.id ?? null;
}
