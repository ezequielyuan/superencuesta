const pctFmt = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
const intFmt = new Intl.NumberFormat("es-AR");

export const fmtPct = (n: number) => `${pctFmt.format(n)}%`;
export const fmtInt = (n: number) => intFmt.format(n);
export const fmtVotes = (n: number) => `${fmtInt(n)} ${n === 1 ? "voto" : "votos"}`;

/** "2026-12-27" -> "27/12/2026" sin pasar por zonas horarias. */
export const fmtDate = (iso: string) => iso.split("-").reverse().join("/");

export const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");

export const isHttpUrl = (s: string) => /^https?:\/\/\S+$/i.test(s);
