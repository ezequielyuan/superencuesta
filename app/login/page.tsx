import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Ingresar", robots: { index: false } };

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <h1 className="wide text-3xl font-extrabold">Administración</h1>
      <p className="mt-1 text-mute">Ingresá con tu cuenta de administrador.</p>
      <LoginForm />
    </div>
  );
}
