import { connection } from "next/server";

/** Hora del servidor, para que las cuentas regresivas no dependan del reloj de cada dispositivo. */
export async function GET() {
  await connection();
  return Response.json({ now: Date.now() }, { headers: { "Cache-Control": "no-store" } });
}
