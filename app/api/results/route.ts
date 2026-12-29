import type { NextRequest } from "next/server";
import { publicClient } from "@/lib/supabase/public";
import type { VoteStat } from "@/lib/types";
import { isUuid } from "@/lib/validate";

const PAGE = 1000; // tope de filas por consulta de la API de Supabase

/** Conteos agregados por opción, provincia y edad (nulas si no se conocen). Nunca expone votos individuales. */
export async function GET(request: NextRequest) {
  const poll = request.nextUrl.searchParams.get("poll") ?? "";
  if (!isUuid(poll)) return Response.json({ error: "Encuesta inválida." }, { status: 400 });

  const db = publicClient();
  const stats: VoteStat[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("community_vote_stats")
      .select("option_id,district_id,age_range,votes")
      .eq("community_poll_id", poll)
      .gt("votes", 0)
      .order("option_id")
      .order("district_id")
      .order("age_range")
      .range(from, from + PAGE - 1);
    if (error) {
      console.error("results", error);
      return Response.json({ error: "No se pudieron leer los resultados." }, { status: 502 });
    }
    stats.push(...data);
    if (data.length < PAGE) break;
  }
  // El CDN absorbe picos de tráfico: como mucho una consulta cada 5 segundos.
  return Response.json({ stats }, { headers: { "Cache-Control": "public, s-maxage=5, stale-while-revalidate=30" } });
}
