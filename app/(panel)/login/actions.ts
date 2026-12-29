"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { clearLoginAttempts, loginKey, registerLoginAttempt } from "@/lib/login-guard";
import { sessionClient } from "@/lib/supabase/server";

export type LoginState = { error?: string };

/** El mismo texto si el correo no existe, la contraseña está mal o la cuenta no es de administración. */
const GENERIC = "Correo o contraseña incorrectos.";

export async function signIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  const field = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : "";
  };
  const email = field("email").trim();
  const password = field("password");
  if (!email || !password) return { error: "Completá correo y contraseña." };
  if (email.length > 254 || password.length > 200) return { error: GENERIC };

  const key = loginKey(await headers());
  const wait = await registerLoginAttempt(key);
  if (wait > 0) {
    const minutes = Math.ceil(wait / 60);
    return { error: `Demasiados intentos fallidos. Probá de nuevo en ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.` };
  }

  const supabase = await sessionClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "invalid_credentials" || error.code === "email_not_confirmed" || error.code === "user_banned") return { error: GENERIC };
    console.error("login", error.code, error.status);
    return { error: "No pudimos iniciar sesión. Probá de nuevo en unos minutos." };
  }
  if (data.user.app_metadata?.role !== "admin") {
    await supabase.auth.signOut({ scope: "local" });
    return { error: GENERIC };
  }
  await clearLoginAttempts(key);
  redirect("/admin");
}

export async function signOut() {
  const supabase = await sessionClient();
  await supabase.auth.signOut();
  redirect("/login");
}
