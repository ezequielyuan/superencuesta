import "server-only";
import { TURNSTILE_ACTION } from "./turnstile-config";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** "off": sin claves, se vota sin este control. "incomplete": hay una sola clave, no se acepta ningún voto. */
export function turnstileStatus(): "on" | "off" | "incomplete" {
  const site = !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const secret = !!process.env.TURNSTILE_SECRET_KEY;
  return site && secret ? "on" : site || secret ? "incomplete" : "off";
}

export async function verifyTurnstile(token: string, ip: string): Promise<"ok" | "rejected" | "unavailable"> {
  if (!token || token.length > 2048) return "rejected";
  try {
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: process.env.TURNSTILE_SECRET_KEY, response: token, ...(ip !== "local" && { remoteip: ip }) }),
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json()) as { success: boolean; action?: string; "error-codes"?: string[] };
    // Las claves de prueba de Cloudflare no devuelven action.
    if (data.success) return data.action && data.action !== TURNSTILE_ACTION ? "rejected" : "ok";
    const codes = data["error-codes"] ?? [];
    if (codes.some((c) => c.includes("secret") || c === "internal-error" || c === "bad-request")) {
      console.error("turnstile", codes);
      return "unavailable";
    }
    return "rejected";
  } catch (error) {
    console.error("turnstile", error);
    return "unavailable";
  }
}
