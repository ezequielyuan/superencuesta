import { createHmac } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { readGeo } from "@/lib/geo";
import { pollPhase } from "@/lib/poll-schedule";
import { serviceClient } from "@/lib/supabase/service";
import { turnstileStatus, verifyTurnstile } from "@/lib/turnstile";
import { isUuid } from "@/lib/validate";
import { clientIp, isBotUserAgent, isOwnOrigin, networkOf } from "@/lib/vote-guard";

const MAX_BODY = 8_000; // un voto real pesa menos de 3 KB, con el token de Turnstile incluido

const CLOSED = {
  inactive: "Esta encuesta no está activa.",
  not_open: "Las urnas todavía no abrieron para esta encuesta.",
  closed: "Las urnas ya cerraron. No se admiten más votos.",
};
/** Errores del trigger private.enforce_poll_schedule, que repite el control al guardar. */
const DB_CLOSED: Record<string, keyof typeof CLOSED> = { SE002: "inactive", SE003: "not_open", SE004: "closed" };

const fail = (error: string, status: number, code?: string) => NextResponse.json({ error, code }, { status });

export async function POST(request: NextRequest) {
  const secret = process.env.VOTE_HASH_SECRET;
  const db = serviceClient();
  const turnstile = turnstileStatus();
  if (!secret || !db || turnstile === "incomplete") {
    console.error("Votación deshabilitada. Revisá SUPABASE_SERVICE_ROLE_KEY, VOTE_HASH_SECRET y que estén las dos claves de Turnstile (o ninguna).");
    return fail("La votación todavía no está habilitada.", 503, "not_configured");
  }

  if (!isOwnOrigin(request.headers)) return fail("Origen no permitido.", 403, "origin");
  const ua = request.headers.get("user-agent") ?? "";
  if (isBotUserAgent(ua)) return fail("No aceptamos votos automatizados.", 403, "bot");

  if (Number(request.headers.get("content-length")) > MAX_BODY) return fail("Pedido demasiado grande.", 413, "invalid");
  const raw = await request.text().catch(() => "");
  if (raw.length > MAX_BODY) return fail("Pedido demasiado grande.", 413, "invalid");
  // Solo se leen los campos esperados, y solo si son texto. Cualquier otro se ignora.
  const body = parseObject(raw);
  // Trampa: el campo es invisible para las personas, solo lo completa un bot.
  if (body?.website_url) return fail("No pudimos registrar tu voto.", 400, "invalid");

  const str = (k: string) => (typeof body?.[k] === "string" ? (body[k] as string) : "");
  const pollId = str("poll_id");
  const optionId = str("option_id");
  const fingerprint = str("fingerprint");
  if (!isUuid(pollId) || !isUuid(optionId)) return fail("Elegí una opción.", 400);
  if (!/^[0-9a-f]{6,64}$/i.test(fingerprint)) return fail("No pudimos validar tu dispositivo.", 400);

  const { data: poll, error: pollError } = await db.from("community_polls").select("is_active,starts_at,ends_at").eq("id", pollId).maybeSingle();
  if (pollError) {
    console.error("vote poll", pollError);
    return fail("No pudimos registrar tu voto. Probá de nuevo.", 502);
  }
  const notOpen = (code: keyof typeof CLOSED) => fail(CLOSED[code], 403, code);
  if (!poll?.is_active) return notOpen("inactive");
  const phase = pollPhase(poll, Date.now());
  if (phase !== "open") return notOpen(phase === "scheduled" ? "not_open" : "closed");

  const cookieName = `se_voto_${pollId}`;
  const duplicate = () => {
    const res = fail("Este dispositivo ya votó en esta encuesta.", 409, "already_voted");
    markVoted(res, cookieName);
    return res;
  };
  if (request.cookies.has(cookieName)) return duplicate();

  const ip = clientIp(request.headers);
  if (turnstile === "on") {
    const check = await verifyTurnstile(str("turnstile_token"), ip);
    if (check === "rejected") return fail("No pudimos verificar que seas una persona. Probá de nuevo.", 403, "turnstile");
    if (check === "unavailable") return fail("La verificación no está disponible en este momento. Probá en unos minutos.", 503, "turnstile");
  }

  // La IP nunca se guarda en claro: solo HMAC-SHA256 irreversibles, distintos para cada encuesta.
  const hmac = (value: string) => createHmac("sha256", secret).update(`${pollId}|${value}`).digest("hex");
  const network = networkOf(ip);
  // La ubicación sale solo de los headers de Vercel. Nada de lo que mande el navegador la modifica.
  const geo = readGeo(request.headers);

  // En la misma transacción, la base vuelve a controlar el horario, aplica el límite de votos por red y actualiza los conteos.
  const { error } = await db.from("community_votes").insert({
    community_poll_id: pollId,
    option_id: optionId,
    district_id: geo.district_id,
    detected_city: geo.city,
    detected_country: geo.country,
    device_hash: hmac(`device|${fingerprint}|${network}|${ua}`),
    ip_hash: hmac(`ip|${network}`),
  });
  if (error?.code === "23505") return duplicate();
  if (error && DB_CLOSED[error.code]) return notOpen(DB_CLOSED[error.code]);
  if (error?.code === "SE001") {
    return fail("Ya se registró el máximo de votos permitido desde esta conexión a internet.", 429, "ip_limit");
  }
  if (error?.code === "23503") return fail("Esa opción no pertenece a la encuesta.", 400);
  if (error) {
    console.error("vote insert", error);
    return fail("No pudimos registrar tu voto. Probá de nuevo.", 502);
  }

  const res = NextResponse.json({ ok: true });
  markVoted(res, cookieName);
  return res;
}

function parseObject(raw: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function markVoted(res: NextResponse, name: string) {
  res.cookies.set(name, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });
}
