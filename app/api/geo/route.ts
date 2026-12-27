import type { NextRequest } from "next/server";
import { readGeo } from "@/lib/geo";

export async function GET(request: NextRequest) {
  return Response.json(readGeo(request.headers), { headers: { "Cache-Control": "private, no-store" } });
}
