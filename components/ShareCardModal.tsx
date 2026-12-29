"use client";

import { Check, Download, Share2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fmtPct } from "@/lib/format";
import { SITE_URL } from "@/lib/site";
import type { ShareData } from "@/lib/types";

const FORMATS = {
  square: { label: "Cuadrado", hint: "1080x1080", w: 1080, h: 1080, scale: 0.27, maxBars: 5 },
  story: { label: "Vertical", hint: "1080x1920", w: 1080, h: 1920, scale: 0.2, maxBars: 8 },
} as const;
type Format = keyof typeof FORMATS;

export function ShareButton({ data, className = "btn btn-alt", label }: { data: ShareData; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {label ? <Download size={16} aria-hidden /> : <Share2 size={16} aria-hidden />} {label ?? "Crear placa"}
      </button>
      {open && <ShareCardModal data={data} onClose={() => setOpen(false)} />}
    </>
  );
}

type ModalProps = {
  data: ShareData;
  onClose: () => void;
  initialFormat?: Format;
  /** Aviso que aparece cuando la imagen ya está lista. */
  notice?: string;
};

export function ShareCardModal({ data, onClose, initialFormat = "square", notice }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [format, setFormat] = useState<Format>(initialFormat);
  const [made, setMade] = useState<{ id: string; file: File | null }>();
  const [attempt, setAttempt] = useState(0);
  const f = FORMATS[format];
  const id = `${format}-${attempt}-${JSON.stringify(data)}`;
  const file = made?.id === id ? made.file : undefined; // undefined: generando, null: falló
  const canShare = !!file && !!navigator.canShare?.({ files: [file] });
  const sharePrimary = !!notice && canShare;

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  // La imagen se genera al abrir: el celular solo deja compartir si la respuesta al toque es inmediata.
  useEffect(() => {
    let alive = true;
    const { w, h, hint } = FORMATS[format];
    async function make() {
      let result: File | null = null;
      try {
        const { toBlob } = await import("html-to-image");
        await document.fonts.ready;
        if (!alive || !card.current) return;
        const blob = await toBlob(card.current, { width: w, height: h, pixelRatio: 1, style: { transform: "none" } });
        if (blob) result = new File([blob], `${data.fileName}-${hint}.png`, { type: "image/png" });
      } catch (e) {
        console.error(e);
      }
      if (alive) setMade({ id, file: result });
    }
    void make();
    return () => {
      alive = false;
    };
  }, [id, format, data.fileName]);

  function download() {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function share() {
    if (!file) return;
    if (!canShare) return download();
    try {
      await navigator.share({ files: [file], title: data.title });
    } catch (e) {
      if ((e as Error).name !== "AbortError") download();
    }
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
      aria-label="Crear placa para redes"
      className="m-auto w-[min(94vw,26rem)] rounded-2xl border border-line bg-surface p-4 text-ink backdrop:bg-black/70"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Placa para redes</h2>
        <button type="button" onClick={onClose} className="btn w-11 px-0" aria-label="Cerrar">
          <X size={20} aria-hidden />
        </button>
      </div>

      {notice && (
        <p role="status" className="mt-1 flex items-start gap-2 rounded-xl bg-raised p-3 text-sm font-medium">
          {file ? <><Check size={18} strokeWidth={3} className="shrink-0 text-ok" aria-hidden /> {notice}</> : file === undefined && "Preparando tu placa…"}
        </p>
      )}

      <div className="mt-2 grid grid-cols-2 gap-2">
        {(Object.keys(FORMATS) as Format[]).map((k) => (
          <button key={k} type="button" aria-pressed={format === k} onClick={() => setFormat(k)} className={`btn flex-col gap-0 py-1.5 ${format === k ? "btn-main" : "btn-alt"}`}>
            {FORMATS[k].label}
            <span className="text-xs font-normal">{FORMATS[k].hint}</span>
          </button>
        ))}
      </div>

      <div className="mx-auto my-4 overflow-hidden rounded-lg" style={{ width: f.w * f.scale, height: f.h * f.scale }}>
        <div ref={card} style={{ width: f.w, height: f.h, transform: `scale(${f.scale})`, transformOrigin: "0 0" }}>
          <CardArt data={data} tall={format === "story"} maxBars={f.maxBars} />
        </div>
      </div>

      {file === null && (
        <div role="alert" className="mb-3 flex items-center justify-between gap-2 text-sm text-danger">
          No se pudo generar la imagen.
          <button type="button" className="btn btn-alt" onClick={() => setAttempt((n) => n + 1)}>Reintentar</button>
        </div>
      )}
      <div className={`grid gap-2 ${sharePrimary ? "grid-cols-[1fr_auto]" : "grid-cols-[auto_1fr]"}`}>
        <button type="button" disabled={!file} onClick={() => void share()} className={`btn ${sharePrimary ? "btn-main" : "btn-alt"}`}>
          <Share2 size={16} aria-hidden /> Compartir
        </button>
        <button type="button" disabled={!file} onClick={download} className={`btn ${sharePrimary ? "btn-alt" : "btn-main"}`}>
          <Download size={16} aria-hidden /> {file === undefined ? "Generando…" : "Descargar PNG"}
        </button>
      </div>
    </dialog>
  );
}

/** Arte de la placa en tamaño real. Colores fijos: sale igual en tema claro u oscuro. */
function CardArt({ data, tall, maxBars }: { data: ShareData; tall: boolean; maxBars: number }) {
  const bars = data.bars.slice(0, maxBars);
  const hidden = data.bars.length - bars.length;
  const max = Math.max(...bars.map((b) => b.pct), 1);
  const host = new URL(SITE_URL).host;
  return (
    <div
      style={{
        width: "100%", height: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column",
        justifyContent: "space-between", padding: tall ? "210px 80px 250px" : "52px 72px 56px",
        background: "#0b1220", color: "#eef2fa", borderTop: "18px solid #ffc52e",
      }}
    >
      <div>
        <div style={{ fontSize: 30, color: "#9fadc8", fontWeight: 600 }}>{data.kicker}</div>
        <div style={{ fontSize: tall ? 80 : 54, fontWeight: 800, lineHeight: 1.08, marginTop: tall ? 14 : 8 }}>{data.title}</div>
        <div style={{ display: "inline-block", marginTop: tall ? 24 : 18, padding: tall ? "8px 20px" : "5px 16px", borderRadius: 12, background: "#ffc52e", color: "#1b1400", fontSize: tall ? 40 : 28, fontWeight: 700 }}>
          {data.segment}
        </div>
        {data.locality && (
          <div style={{ display: "inline-block", marginTop: tall ? 24 : 18, marginLeft: 14, padding: tall ? "5px 18px" : "2px 14px", borderRadius: 12, border: "3px solid #2a3857", color: "#eef2fa", fontSize: tall ? 40 : 28, fontWeight: 600 }}>
            {data.locality}
          </div>
        )}
      </div>

      <div style={{ display: "grid", gap: data.optionsOnly && tall ? 24 : tall ? 44 : 14 }}>
        {data.optionsOnly && bars.map((b) => (
          <div key={b.key} style={{ display: "flex", alignItems: "center", gap: 24, padding: tall ? "24px 32px" : "12px 24px", borderRadius: 24, background: "#1c2843", fontSize: tall ? 46 : 33, fontWeight: 600 }}>
            <span style={{ width: tall ? 40 : 28, height: tall ? 40 : 28, borderRadius: 99, background: b.color, flexShrink: 0 }} />
            {b.label}
          </div>
        ))}
        {data.optionsOnly && hidden > 0 && <div style={{ fontSize: tall ? 36 : 28, color: "#9fadc8" }}>{hidden === 1 ? "y 1 opción más" : `y ${hidden} opciones más`}</div>}
        {!data.optionsOnly && bars.map((b) => (
          <div key={b.key}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 24 }}>
              <span style={{ fontSize: tall ? 46 : 33, fontWeight: 600 }}>{b.label}</span>
              <span style={{ fontSize: tall ? 60 : 40, fontWeight: 800 }}>{fmtPct(b.pct)}</span>
            </div>
            <div style={{ height: tall ? 34 : 20, borderRadius: 99, background: "#1c2843", marginTop: tall ? 8 : 4, overflow: "hidden" }}>
              <div style={{ width: `${(b.pct / max) * 100}%`, height: "100%", borderRadius: 99, background: b.color }} />
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 40 }}>
        <div style={{ fontSize: tall ? 30 : 25, color: "#9fadc8", lineHeight: 1.35, flex: 1 }}>{data.footnote}</div>
        <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
          <div style={{ fontSize: tall ? 50 : 40 }}>
            <span style={{ fontWeight: 500 }}>Super</span>
            <span style={{ fontWeight: 800, color: "#ffc52e" }}>Encuesta</span>
          </div>
          {!host.startsWith("localhost") && <div style={{ fontSize: 24, color: "#9fadc8" }}>{host}</div>}
        </div>
      </div>
    </div>
  );
}
