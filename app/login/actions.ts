"use server";

import { redirect } from "next/navigation";
import { sessionClient } from "@/lib/supabase/server";

export type LoginState = { error?: string };

export async function signIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Completá correo y contraseña." };

  const supabase = await sessionClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: error.code === "invalid_credentials" ? "Correo o contraseña incorrectos." : "No pudimos iniciar sesión. Probá de nuevo." };
  }
  if (data.user.app_metadata?.role !== "admin") {
    await supabase.auth.signOut();
    return { error: "Tu cuenta no tiene permisos de administración." };
  }
  redirect("/admin");
}

export async function signOut() {
  const supabase = await sessionClient();
  await supabase.auth.signOut();
  redirect("/login");
}
