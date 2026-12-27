import { createHash, timingSafeEqual } from "node:crypto";
import { trackerResponse } from "@/lib/poll-tracker";

export const maxDuration = 300;

const digest = (s: string) => createHash("sha256").update(s).digest();

async function handle(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "Falta configurar CRON_SECRET en el servidor." }, { status: 503 });
  const given = request.headers.get("authorization") ?? "";
  if (!timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) return Response.json({ error: "No autorizado." }, { status: 401 });
  return trackerResponse();
}

/** GET: Vercel Cron o pruebas. POST: GitHub Actions. */
export { handle as GET, handle as POST };
