import type { NextRequest } from "next/server";
import { z } from "zod";
import { TrackerError } from "@/lib/poll-tracker";
import { importPoll } from "@/lib/poll-tracker/import";
import { denyNonAdmin } from "@/lib/supabase/server";
import { stripControl } from "@/lib/validate";
import { isOwnOrigin } from "@/lib/vote-guard";

export const maxDuration = 180;

const Body = z
  .object({
    source_url: z.string("El link no es válido.").trim().max(1000, "El link es demasiado largo."),
    text: z.string("El texto no es válido.").max(40_000, "El texto es demasiado largo: pegá solo la parte de la encuesta.").transform((s) => stripControl(s).trim()),
  })
  .refine((b) => b.source_url || b.text, "Pegá el link o el texto de la nota.");

/** "Importar con IA": lee una nota y devuelve el formulario completo para revisar. No guarda nada. */
export async function POST(request: NextRequest) {
  if (!isOwnOrigin(request.headers)) return Response.json({ error: "Origen no permitido." }, { status: 403 });
  const denied = await denyNonAdmin();
  if (denied) return denied;
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: body.error.issues[0]?.message ?? "Datos inválidos." }, { status: 400 });
  try {
    return Response.json(await importPoll(body.data), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("parse-poll", error);
    const known = error instanceof TrackerError;
    return Response.json({ error: known ? error.message : "No se pudo importar la nota. Probá de nuevo." }, { status: known ? error.status : 500 });
  }
}
