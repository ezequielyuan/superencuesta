import { createHmac } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { readGeo } from "@/lib/geo";
import { VOTE_DISTRICTS } from "@/lib/districts";
import { serviceClient } from "@/lib/supabase/service";
import { AGE_RANGES } from "@/lib/types";

const UUID = /^[0-9a-f-]{36}$/i;
const MAX_PER_IP = 30; // por encuesta, cada 10 minutos (las redes móviles comparten IP)
const WINDOW_MS = 10 * 60 * 1000;

const fail = (error: string, status: number, code?: string) => NextResponse.json({ error, code }, { status });

export async function POST(request: NextRequest) {
  const secret = process.env.VOTE_HASH_SECRET;
  const db = serviceClient();
  if (!secret || !db) {
    console.error("Falta SUPABASE_SERVICE_ROLE_KEY o VOTE_HASH_SECRET");
    return fail("La votación todavía no está habilitada.", 503, "not_configured");
  }

  // Solo aceptamos votos emitidos desde nuestra propia página.
  const origin = request.headers.get("origin");
  if (origin && URL.parse(origin)?.host !== request.headers.get("host")) return fail("Origen no permitido.", 403);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const str = (k: string) => (typeof body?.[k] === "string" ? (body[k] as string) : "");
  const pollId = str("poll_id");
  const optionId = str("option_id");
  const districtId = str("district_id");
  const ageRange = str("age_range");
  const fingerprint = str("fingerprint");

  if (!UUID.test(pollId) || !UUID.test(optionId)) return fail("Elegí una opción.", 400);
  if (!VOTE_DISTRICTS.some((d) => d.id === districtId)) return fail("Elegí tu provincia.", 400);
  if (!(AGE_RANGES as readonly string[]).includes(ageRange)) return fail("Elegí tu rango de edad.", 400);
  if (!/^[0-9a-f]{6,64}$/i.test(fingerprint)) return fail("No pudimos validar tu dispositivo.", 400);

  const cookieName = `se_voto_${pollId}`;
  const duplicate = () => {
    const res = fail("Este dispositivo ya votó en esta encuesta.", 409, "already_voted");
    markVoted(res, cookieName);
    return res;
  };
  if (request.cookies.has(cookieName)) return duplicate();

  const { data: poll } = await db.from("community_polls").select("is_active").eq("id", pollId).maybeSingle();
  if (!poll?.is_active) return fail("Esta encuesta está cerrada.", 410, "closed");

  // La IP nunca se guarda en claro: solo HMAC irreversibles, distintos para cada encuesta.
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const ua = request.headers.get("user-agent") ?? "";
  const hmac = (value: string) => createHmac("sha256", secret).update(`${pollId}|${value}`).digest("hex");
  const ipHash = hmac(`ip|${ip}`);

  const { count, error: countError } = await db
    .from("community_votes")
    .select("id", { count: "exact", head: true })
    .eq("community_poll_id", pollId)
    .eq("ip_hash", ipHash)
    .gte("created_at", new Date(Date.now() - WINDOW_MS).toISOString());
  if (countError) {
    console.error("vote rate check", countError);
    return fail("No pudimos registrar tu voto. Probá de nuevo.", 502);
  }
  if ((count ?? 0) >= MAX_PER_IP) return fail("Hay muchos votos desde tu red. Probá en unos minutos.", 429);

  const geo = readGeo(request.headers);
  // El trigger community_votes_sync incrementa votes_count y los agregados en la misma transacción.
  const { error } = await db.from("community_votes").insert({
    community_poll_id: pollId,
    option_id: optionId,
    district_id: districtId,
    age_range: ageRange,
    detected_city: geo.city,
    detected_country: geo.country,
    device_hash: hmac(`device|${fingerprint}|${ip}|${ua}`),
    ip_hash: ipHash,
  });
  if (error?.code === "23505") return duplicate();
  if (error?.code === "23503") return fail("Esa opción no pertenece a la encuesta.", 400);
  if (error) {
    console.error("vote insert", error);
    return fail("No pudimos registrar tu voto. Probá de nuevo.", 502);
  }

  const res = NextResponse.json({ ok: true });
  markVoted(res, cookieName);
  return res;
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
