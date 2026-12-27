"use client";

import { useActionState } from "react";
import { signIn } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, {});
  return (
    <form action={action} className="card mt-6 grid gap-4 p-5">
      <label className="grid gap-1 text-sm text-mute">
        Correo
        <input name="email" type="email" autoComplete="username" required className="field" />
      </label>
      <label className="grid gap-1 text-sm text-mute">
        Contraseña
        <input name="password" type="password" autoComplete="current-password" required className="field" />
      </label>
      {state.error && <p role="alert" className="text-sm font-medium text-danger">{state.error}</p>}
      <button className="btn btn-main" disabled={pending}>{pending ? "Ingresando…" : "Ingresar"}</button>
    </form>
  );
}
