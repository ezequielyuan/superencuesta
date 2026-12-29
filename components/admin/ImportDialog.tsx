"use client";

import { Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ImportedPoll } from "@/lib/poll-tracker/import";
import { Field, Message } from "./ui";

/** Pide el link o el texto de una nota y devuelve el formulario completado por la IA. */
export function ImportDialog({ onClose, onImported }: { onClose: () => void; onImported: (result: ImportedPoll) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController>(null);
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    return () => request.current?.abort();
  }, []);

  async function submit() {
    if (!url.trim() && !text.trim()) return setError("Pegá el link o el texto de la nota.");
    const control = new AbortController();
    request.current = control;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/parse-poll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source_url: url, text }),
        signal: control.signal,
      });
      const data = (await res.json()) as ImportedPoll & { error?: string };
      if (control.signal.aborted) return;
      if (res.ok) return onImported(data);
      setError(data.error || "No se pudo importar la nota. Probá de nuevo.");
    } catch {
      if (control.signal.aborted) return;
      setError("Se cortó la conexión. Probá de nuevo.");
    }
    setLoading(false);
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="importar-titulo" className="m-auto w-[min(94vw,36rem)] rounded-2xl border border-line bg-surface p-4 text-ink backdrop:bg-black/70 sm:p-6">
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <div className="flex items-center justify-between gap-2">
          <h2 id="importar-titulo" className="text-xl font-bold">Importar encuesta con IA</h2>
          <button type="button" onClick={onClose} className="btn w-11 px-0" aria-label="Cerrar"><X size={20} aria-hidden /></button>
        </div>
        <Field label="URL de la nota"><input type="url" className="field" placeholder="https://www.letrap.com.ar/…" maxLength={1000} value={url} onChange={(e) => setUrl(e.target.value)} /></Field>
        <Field label="Texto de la nota (opcional, útil si el diario tiene muro de registro)">
          <textarea rows={8} className="field py-2" maxLength={40000} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <Message message={error ? { ok: false, text: error } : null} />
        <button className="btn btn-main" disabled={loading}>
          <Sparkles size={18} aria-hidden className={loading ? "animate-pulse" : ""} /> {loading ? "Leyendo la nota…" : "Completar formulario"}
        </button>
        <p className="text-sm text-mute">No se guarda nada todavía: vas a poder revisar y corregir los datos.</p>
      </form>
    </dialog>
  );
}
