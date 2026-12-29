import type { NextRequest } from "next/server";
import { trackerResponse } from "@/lib/poll-tracker";
import { denyNonAdmin } from "@/lib/supabase/server";
import { isOwnOrigin } from "@/lib/vote-guard";

export const maxDuration = 300;

/** Botón del panel. proxy.ts no cubre /api, así que la sesión se verifica acá. */
export async function POST(request: NextRequest) {
  if (!isOwnOrigin(request.headers)) return Response.json({ error: "Origen no permitido." }, { status: 403 });
  return (await denyNonAdmin()) ?? trackerResponse();
}
