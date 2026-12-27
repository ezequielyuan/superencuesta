import type { NextRequest } from "next/server";
import { trackerResponse } from "@/lib/poll-tracker";
import { adminClient } from "@/lib/supabase/server";

export const maxDuration = 300;

/** Botón del panel. proxy.ts no cubre /api, así que la sesión se verifica acá. */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && URL.parse(origin)?.host !== request.headers.get("host")) return Response.json({ error: "Origen no permitido." }, { status: 403 });
  if (!(await adminClient())) return Response.json({ error: "Tu sesión venció. Volvé a ingresar." }, { status: 401 });
  return trackerResponse();
}
