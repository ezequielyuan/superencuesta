import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20">
      <h1 className="wide text-3xl font-extrabold">No encontramos esa página</h1>
      <p className="mt-2 text-mute">Puede que el enlace haya cambiado.</p>
      <Link href="/" className="btn btn-main mt-6">Ir al mapa 2027</Link>
    </div>
  );
}
