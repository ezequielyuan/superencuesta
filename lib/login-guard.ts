import "server-only";
import { createHmac } from "node:crypto";
import { serviceClient } from "./supabase/service";
import { clientIp, networkOf } from "./vote-guard";

const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60_000;

/** Respaldo por instancia, solo si la base no responde o falta SUPABASE_SERVICE_ROLE_KEY. */
const memory = new Map<string, { attempts: number; at: number }>();

function memoryWait(key: string, now: number) {
  for (const [k, v] of memory) if (now - v.at >= LOCK_MS) memory.delete(k);
  const entry = memory.get(key);
  if (entry && entry.attempts >= MAX_ATTEMPTS) return Math.ceil((entry.at + LOCK_MS - now) / 1000);
  memory.set(key, { attempts: (entry?.attempts ?? 0) + 1, at: now });
  return 0;
}

/** Clave de la red que intenta ingresar. La IP no se guarda en claro. */
export function loginKey(h: Headers) {
  const secret = process.env.VOTE_HASH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "local";
  return createHmac("sha256", secret).update(`login|${networkOf(clientIp(h))}`).digest("hex");
}

/** Cuenta el intento. Devuelve 0 si se puede probar la contraseña, o los segundos que faltan para volver a intentar. */
export async function registerLoginAttempt(key: string): Promise<number> {
  const db = serviceClient();
  if (db) {
    const { data, error } = await db.rpc("register_login_attempt", { p_ip_hash: key });
    if (!error) return data;
    console.error("login guard", error);
  }
  return memoryWait(key, Date.now());
}

/** Después de un ingreso correcto, el contador vuelve a cero. */
export async function clearLoginAttempts(key: string) {
  memory.delete(key);
  const { error } = (await serviceClient()?.from("login_attempts").delete().eq("ip_hash", key)) ?? {};
  if (error) console.error("login guard", error);
}
