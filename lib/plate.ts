import { fmtPct } from "./format";
import type { Bar, ShareData } from "./types";

/** Se dibuja directo en un canvas: funciona igual en Safari y en los navegadores internos de Instagram o Facebook. */
export const PLATE_FORMATS = {
  square: { label: "Cuadrado", hint: "1080x1080", w: 1080, h: 1080 },
  story: { label: "Vertical", hint: "1080x1920", w: 1080, h: 1920 },
} as const;
export type PlateFormat = keyof typeof PLATE_FORMATS;

// Colores fijos de alto contraste: la placa sale igual en tema claro u oscuro.
const BG = "#070B14";
const CARD = "#111827";
const BORDER = "#334155";
const TRACK = "#1E293B";
const WHITE = "#FFFFFF";
const YELLOW = "#FACC15";
const META = "#E2E8F0";
const META_2 = "#CBD5E1";
const DOMAIN = "superencuesta.online";

const X = 52; // margen lateral
const GAP = 14;

const SIZES = {
  // La historia deja libres las franjas que Instagram y TikTok tapan arriba y abajo.
  square: { top: 46, bottom: 40, kicker: 32, title: [68, 44, 3], chip: 32, foot: 26, brand: 44, minCard: 88, maxCard: 180, ref: 114, minScale: 1, label: 40, pct: 54, bar: 18, gap: 24 },
  story: { top: 210, bottom: 240, kicker: 38, title: [92, 58, 4], chip: 42, foot: 31, brand: 54, minCard: 92, maxCard: 250, ref: 140, minScale: 0.86, label: 50, pct: 70, bar: 26, gap: 40 },
} as const;

type Ctx = CanvasRenderingContext2D;

function rgb(hex: string): [number, number, number] {
  const h = /^#[0-9a-f]{6}$/i.test(hex) ? hex : "#94A3B8";
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}
const luminance = (c: number[]) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const TRACK_LUM = luminance(rgb(TRACK));

/** Aclara los colores oscuros hasta que se distingan del carril (contraste mínimo 3:1). */
export function vivid(hex: string) {
  let c: number[] = rgb(hex);
  while ((luminance(c) + 0.05) / (TRACK_LUM + 0.05) < 3) c = c.map((v) => Math.min(255, Math.ceil(v + (255 - v) * 0.12)));
  return `rgb(${c.join(",")})`;
}

function ellipsize(ctx: Ctx, text: string, width: number) {
  if (ctx.measureText(text).width <= width) return text;
  const chars = [...text];
  while (chars.length && ctx.measureText(`${chars.join("").trimEnd()}…`).width > width) chars.pop();
  return `${chars.join("").trimEnd()}…`;
}

/** Corta el texto en renglones; lo que no entra en `max` termina en puntos suspensivos. */
function wrap(ctx: Ctx, text: string, width: number, max = Infinity) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  const kept = lines.length > max ? [...lines.slice(0, max - 1), lines.slice(max - 1).join(" ")] : lines;
  return kept.map((l) => ellipsize(ctx, l, width));
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill?: string, stroke?: string) {
  const c = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  // Con arcTo y no roundRect, que falta en celulares viejos.
  ctx.moveTo(x + c, y);
  ctx.arcTo(x + w, y, x + w, y + h, c);
  ctx.arcTo(x + w, y + h, x, y + h, c);
  ctx.arcTo(x, y + h, x, y, c);
  ctx.arcTo(x, y, x + w, y, c);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function draw(ctx: Ctx, data: ShareData, format: PlateFormat, family: string) {
  const { w: W, h: H } = PLATE_FORMATS[format];
  const s = SIZES[format];
  const inner = W - X * 2;
  const font = (weight: number, size: number) => { ctx.font = `${weight} ${size}px ${family}`; };
  const text = (t: string, x: number, y: number, color: string, align: CanvasTextAlign = "left") => {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(t, x, y);
  };

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, 0, W, 16);

  // ---- Encabezado ----
  ctx.textBaseline = "alphabetic";
  let y = s.top + s.kicker;
  font(700, s.kicker);
  text(ellipsize(ctx, data.kicker, inner), X, y, META);

  const [big, small, maxLines] = s.title;
  let size: number = big;
  let title: string[];
  for (;;) {
    font(900, size);
    title = wrap(ctx, data.title, inner);
    if ((title.length <= maxLines && title.every((l) => !l.endsWith("…"))) || size <= small) break;
    size -= 4;
  }
  title = wrap(ctx, data.title, inner, maxLines);
  y += s.kicker * 0.5;
  for (const line of title) {
    y += size * 1.12;
    text(line, X, y, WHITE);
  }

  y += s.kicker * 0.9;
  const chipH = s.chip * 1.6;
  let chipX = X;
  const chips = [{ label: data.segment, fill: YELLOW, stroke: undefined, color: "#0B1120" }, ...(data.locality ? [{ label: data.locality, fill: CARD, stroke: META_2, color: WHITE }] : [])];
  ctx.textBaseline = "middle";
  for (const c of chips) {
    font(800, s.chip);
    const label = ellipsize(ctx, c.label, X + inner - chipX - s.chip * 1.2);
    const width = ctx.measureText(label).width + s.chip * 1.2;
    box(ctx, chipX, y, width, chipH, 14, c.fill, c.stroke);
    text(label, chipX + s.chip * 0.6, y + chipH / 2 + 2, c.color);
    chipX += width + 14;
  }
  const headerEnd = y + chipH;

  // ---- Pie ----
  ctx.textBaseline = "alphabetic";
  font(900, s.brand);
  const encuesta = ctx.measureText("Encuesta").width;
  font(600, s.brand);
  const brandW = encuesta + ctx.measureText("Super").width;
  font(700, s.foot + 3);
  const right = Math.max(brandW, ctx.measureText(DOMAIN).width);
  font(600, s.foot);
  const notes = wrap(ctx, data.footnote, inner - right - 40, 4);
  const footH = Math.max(notes.length * s.foot * 1.3, s.brand + s.foot * 1.5);
  const footY = H - s.bottom - footH;
  ctx.fillStyle = BORDER;
  ctx.fillRect(X, footY - s.gap, inner, 3);
  notes.forEach((line, i) => text(line, X, footY + s.foot + i * s.foot * 1.3, META));
  font(900, s.brand);
  text("Encuesta", X + inner, footY + s.brand * 0.85, YELLOW, "right");
  font(600, s.brand);
  text("Super", X + inner - encuesta, footY + s.brand * 0.85, WHITE, "right");
  font(700, s.foot + 3);
  text(DOMAIN, X + inner, footY + s.brand * 0.85 + s.foot * 1.5, META, "right");

  // ---- Tarjetas: entran las que se leen bien y el resto se avisa ----
  const top = headerEnd + s.gap;
  const room = footY - s.gap * 2 - top;
  const moreH = s.foot * 1.7;
  const fits = (h: number) => Math.max(1, Math.floor((h + GAP) / (s.minCard + GAP)));
  const all = data.bars;
  const bars = all.length <= fits(room) ? all : all.slice(0, fits(room - moreH));
  const hidden = all.length - bars.length;
  const space = room - (hidden ? moreH : 0);
  const cardH = Math.min(s.maxCard, (space - GAP * (bars.length - 1)) / bars.length);
  // La letra y las barras acompañan el alto de la tarjeta: crecen con pocas opciones.
  const k = Math.min(1.4, Math.max(s.minScale, cardH / s.ref));
  const used = bars.length * (cardH + GAP) - GAP;
  const max = Math.max(...bars.map((b) => b.pct), 1);
  let cy = top + Math.max(0, (space - used) / 2);
  for (const b of bars) {
    box(ctx, X, cy, inner, cardH, 22, CARD, BORDER);
    if (data.optionsOnly) option(b, cy);
    else result(b, cy);
    cy += cardH + GAP;
  }
  if (hidden) {
    const [one, many] = data.optionsOnly ? ["opción", "opciones"] : ["resultado", "resultados"];
    font(700, s.foot + 2);
    ctx.textBaseline = "middle";
    text(`y ${hidden} ${hidden === 1 ? one : many} más en ${DOMAIN}`, X, cy + moreH / 2 - GAP / 2, META);
  }

  /** Letra más grande que entra en el ancho. Recién después recorta con puntos suspensivos. */
  function fit(label: string, weight: number, width: number) {
    let px = Math.round(s.label * k);
    font(weight, px);
    while (px > s.label * 0.6 && ctx.measureText(label).width > width) font(weight, (px -= 2));
    return ellipsize(ctx, label, width);
  }

  function option(b: Bar, at: number) {
    const mid = at + cardH / 2;
    const dot = s.label * k * 0.42;
    ctx.beginPath();
    ctx.arc(X + 34 + dot, mid, dot, 0, Math.PI * 2);
    ctx.fillStyle = vivid(b.color);
    ctx.fill();
    ctx.textBaseline = "middle";
    const left = X + 34 + dot * 2 + 26;
    text(fit(b.label, 800, X + inner - 28 - left), left, mid + 2, WHITE);
  }

  function result(b: Bar, at: number) {
    const pad = 28;
    const full = inner - pad * 2;
    // El bloque texto + barra queda centrado en la tarjeta.
    const size = s.pct * k;
    const bar = s.bar * k;
    const gap = size * 0.22;
    const base = at + (cardH - (size * 0.72 + gap + bar)) / 2 + size * 0.72;
    ctx.textBaseline = "alphabetic";
    font(900, size);
    const pct = fmtPct(b.pct);
    const pctW = ctx.measureText(pct).width;
    text(pct, X + inner - pad, base, YELLOW, "right");
    text(fit(b.label, 800, full - pctW - 28), X + pad, base, WHITE);
    box(ctx, X + pad, base + gap, full, bar, 99, TRACK);
    if (b.pct > 0) box(ctx, X + pad, base + gap, Math.max(bar, (b.pct / max) * full), bar, 99, vivid(b.color));
  }
}

const timeout = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Genera el PNG en tamaño real. Lanza un error si el navegador no puede crear la imagen. */
export async function makePlate(data: ShareData, format: PlateFormat): Promise<File> {
  const { w, h, hint } = PLATE_FORMATS[format];
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  // Si la tipografía tarda o falla, la placa sale igual con la del sistema.
  await Promise.race([Promise.all([600, 700, 800, 900].map((n) => document.fonts.load(`${n} 40px ${family}`))).catch(() => {}), timeout(2500)]);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("canvas 2d no disponible");
  draw(ctx, data, format, family);
  // Con toDataURL y no toBlob, que espera a que el navegador esté desocupado: el celular exige compartir enseguida del toque.
  const [head, base64] = canvas.toDataURL("image/png").split(",");
  if (!base64 || !head.includes("image/png")) throw new Error("el canvas no devolvió la imagen");
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new File([bytes], `${data.fileName}-${hint}.png`, { type: "image/png" });
}
