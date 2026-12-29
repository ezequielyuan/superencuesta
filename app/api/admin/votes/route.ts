import type { NextRequest } from "next/server";
import { denyNonAdmin } from "@/lib/supabase/server";
import { serviceClient } from "@/lib/supabase/service";
import { isUuid } from "@/lib/validate";

/** Auditoría de votos de una encuesta. Los votos solo los lee service_role, después de verificar la sesión de admin. */
export async function GET(request: NextRequest) {
  const denied = await denyNonAdmin();
  if (denied) return denied;
  const poll = request.nextUrl.searchParams.get("poll") ?? "";
  if (!isUuid(poll)) return Response.json({ error: "Encuesta inválida." }, { status: 400 });
  const db = serviceClient();
  if (!db) return Response.json({ error: "Falta configurar el servidor para leer los votos." }, { status: 503 });
  const { data, error } = await db.rpc("vote_audit", { p_poll: poll });
  if (error) {
    console.error("vote audit", error);
    return Response.json({ error: "No se pudieron leer los votos." }, { status: 502 });
  }
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
