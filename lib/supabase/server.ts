import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";

/** Cliente con la sesión del usuario (cookies). RLS se aplica con sus permisos. */
export async function sessionClient() {
  const store = await cookies();
  return createServerClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Desde un Server Component no se pueden escribir cookies: las refresca proxy.ts.
        }
      },
    },
  });
}

/** Devuelve el cliente si hay un admin logueado; si no, null. */
export async function adminClient() {
  const supabase = await sessionClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.app_metadata?.role === "admin" ? supabase : null;
}

/** Control de acceso para /api/admin/*. null si es admin; si no, la respuesta 401 (sin sesión) o 403 (sin permiso). */
export async function denyNonAdmin(): Promise<Response | null> {
  const supabase = await sessionClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return Response.json({ error: "Tu sesión venció. Volvé a ingresar." }, { status: 401 });
  if (data.user.app_metadata?.role !== "admin") return Response.json({ error: "No tenés permiso para esta operación." }, { status: 403 });
  return null;
}
