import type { NextRequest } from "next/server";
import { adminClient } from "@/lib/supabase/server";
import { serviceClient } from "@/lib/supabase/service";

/** Auditoría de votos de una encuesta. Los votos solo los lee service_role, después de verificar la sesión de admin. */
export async function GET(request: NextRequest) {
  if (!(await adminClient())) return Response.json({ error: "Tu sesión venció. Volvé a ingresar." }, { status: 401 });
  const poll = request.nextUrl.searchParams.get("poll") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(poll)) return Response.json({ error: "Encuesta inválida." }, { status: 400 });
  const db = serviceClient();
  if (!db) return Response.json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY en el servidor." }, { status: 503 });
  const { data, error } = await db.rpc("vote_audit", { p_poll: poll });
  if (error) {
    console.error("vote audit", error);
    return Response.json({ error: "No se pudieron leer los votos." }, { status: 502 });
  }
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
