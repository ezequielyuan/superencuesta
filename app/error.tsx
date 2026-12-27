"use client";

export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20">
      <h1 className="wide text-3xl font-extrabold">Algo falló al cargar la página</h1>
      <p className="mt-2 text-mute">Probá recargar en unos segundos.{error.digest && ` Código: ${error.digest}`}</p>
      <button type="button" className="btn btn-main mt-6" onClick={() => location.reload()}>Recargar</button>
    </div>
  );
}
