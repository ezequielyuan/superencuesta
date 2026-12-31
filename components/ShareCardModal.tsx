"use client";

import { Check, ChevronUp, Copy, Download, Link2, Share2, X } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState, type SyntheticEvent } from "react";
import { fmtPct } from "@/lib/format";
import { makePlate, PLATE_FORMATS, type PlateFormat } from "@/lib/plate";
import { copyText, shareLinks } from "@/lib/share";
import type { ShareData } from "@/lib/types";
import { BrandIcon } from "./BrandIcon";

export function ShareButton({ data, className = "btn btn-alt", label }: { data: ShareData; className?: string; label?: string }) {
  // Copia de los datos al abrir: los votos que siguen entrando no reinician la placa mientras se comparte.
  const [plate, setPlate] = useState<ShareData | null>(null);
  return (
    <>
      <button type="button" className={className} onClick={() => setPlate(data)}>
        {label ? <Download size={16} aria-hidden /> : <Share2 size={16} aria-hidden />} {label ?? "Crear placa"}
      </button>
      {plate && <ShareCardModal data={plate} onClose={() => setPlate(null)} />}
    </>
  );
}

const NETWORKS = [
  { id: "whatsapp", name: "WhatsApp" },
  { id: "instagram", name: "Instagram" },
  { id: "facebook", name: "Facebook" },
  { id: "x", name: "X (Twitter)" },
  { id: "tiktok", name: "TikTok" },
] as const;
export type Network = (typeof NETWORKS)[number]["id"];

const isMobile = () =>
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Copia el PNG. false si el navegador no lo permite o no responde. */
async function copyImage(file: File) {
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) return false;
  const write = navigator.clipboard.write([new ClipboardItem({ "image/png": file })]).then(() => true, () => false);
  return Promise.race([write, new Promise<boolean>((r) => setTimeout(() => r(false), 1500))]);
}

function saveFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

type Notice = { text: string; link?: { href: string; label: string } };

type ModalProps = {
  /** Tiene que ser siempre el mismo objeto mientras el modal está abierto. */
  data: ShareData;
  onClose: () => void;
  initialFormat?: PlateFormat;
  /** Aviso que aparece cuando la imagen ya está lista. */
  notice?: string;
  /** Red a la que se comparte sola la placa apenas está lista, sin pasar por el menú. */
  autoShare?: Network;
};

export function ShareCardModal({ data, onClose, initialFormat = "square", notice: initialNotice, autoShare }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [format, setFormat] = useState<PlateFormat>(initialFormat);
  const [made, setMade] = useState<{ id: string; file: File | null; url?: string }>();
  const [attempt, setAttempt] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(initialNotice ? { text: initialNotice } : null);
  const f = PLATE_FORMATS[format];
  const id = `${format}-${attempt}`;
  const current = made?.id === id ? made : undefined;
  const file = current?.file; // undefined: generando, null: falló

  const autoShared = useRef(false);
  const onReady = useEffectEvent((ready: File) => {
    if (!autoShare || autoShared.current) return;
    autoShared.current = true;
    void shareTo(autoShare, ready);
  });

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  // La imagen se genera al abrir: el celular solo deja compartir si la respuesta al toque es inmediata.
  useEffect(() => {
    let alive = true;
    let url: string | undefined;
    makePlate(data, format).then(
      (result) => {
        if (!alive) return;
        url = URL.createObjectURL(result);
        setMade({ id, file: result, url });
        onReady(result);
      },
      (e) => {
        console.error("placa", e);
        if (alive) setMade({ id, file: null });
      },
    );
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, format, data]);

  async function shareTo(network: Network, file: File) {
    setMenuOpen(false);
    const name = NETWORKS.find((n) => n.id === network)!.name;
    const mobile = isMobile();
    const payload = { files: [file], text: `${data.text} ${data.url}` };

    if (mobile && navigator.canShare?.(payload)) {
      // Instagram y TikTok descartan el texto: queda copiado para pegarlo. Sin await, para no perder el toque.
      if (network === "instagram") void copyText(data.url);
      if (network === "tiktok") void copyText(payload.text);
      try {
        await navigator.share(payload);
        return;
      } catch (e) {
        const reason = (e as Error).name;
        if (reason === "AbortError") return;
        // El navegador exige un toque más reciente: la imagen ya está lista, alcanza con tocar de nuevo.
        if (reason === "NotAllowedError") return setNotice({ text: `Placa lista — tocá “Compartir placa” y elegí ${name}.` });
      }
    }

    const links = shareLinks(data.text, data.url, !mobile);
    const href = network === "instagram" ? "https://www.instagram.com/" : network === "tiktok" ? "https://www.tiktok.com/upload" : links[network];
    // Se copia antes de abrir la ventana: el portapapeles exige que esta página tenga el foco.
    const copied = network === "instagram" ? await copyText(data.url) : network === "tiktok" ? await copyText(payload.text) : await copyImage(file);
    saveFile(file);
    const win = window.open(href, "_blank");
    if (win) win.opener = null;
    const link = { href, label: `Abrir ${name}` };
    if (network === "tiktok") {
      return setNotice({ text: copied ? "Placa descargada y texto copiado — subila en TikTok." : "Placa descargada — subila en TikTok. El texto no se pudo copiar.", link });
    }
    setNotice({
      text: [
        win ? "Placa lista — adjuntala en la ventana que se abrió." : `Placa lista — abrí ${name} y adjuntala.`,
        "El PNG se descargó.",
        copied && (network === "instagram" ? "El link quedó copiado." : "También quedó copiado: podés pegarlo."),
        network === "facebook" && "La ventana de Facebook comparte el link; para subir la imagen, creá una publicación.",
      ].filter(Boolean).join(" "),
      link,
    });
  }

  async function copyPlate() {
    if (!file) return;
    setMenuOpen(false);
    if (await copyImage(file)) return setNotice({ text: "¡Imagen copiada! Pegala donde quieras." });
    saveFile(file);
    setNotice({ text: "Tu navegador no permite copiar imágenes, así que descargamos el PNG." });
  }

  async function copyLink() {
    setMenuOpen(false);
    setNotice({ text: (await copyText(data.url)) ? "¡Link copiado!" : `No se pudo copiar. El link es ${data.url}` });
  }

  /** Escape cierra primero el menú y después el modal. Sin esperar al evento `close`, que puede llegar tarde y cerrar una placa recién reabierta. */
  function onCancel(e: SyntheticEvent) {
    e.preventDefault();
    if (menuOpen) setMenuOpen(false);
    else onClose();
  }

  const item = "flex min-h-11 items-center gap-2 rounded-lg px-3 text-left text-sm font-semibold hover:bg-raised";
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onCancel={onCancel}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
        else if (!menu.current?.contains(e.target as Node)) setMenuOpen(false);
      }}
      aria-label="Crear placa para redes"
      className="m-auto w-[min(94vw,26rem)] rounded-2xl border border-line bg-surface p-4 text-ink backdrop:bg-black/70"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Placa para redes</h2>
        <button type="button" onClick={onClose} className="btn w-11 px-0" aria-label="Cerrar">
          <X size={20} aria-hidden />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2">
        {(Object.keys(PLATE_FORMATS) as PlateFormat[]).map((k) => (
          <button key={k} type="button" aria-pressed={format === k} onClick={() => setFormat(k)} className={`btn flex-col gap-0 py-1.5 ${format === k ? "btn-main" : "btn-alt"}`}>
            {PLATE_FORMATS[k].label}
            <span className="text-xs font-normal">{PLATE_FORMATS[k].hint}</span>
          </button>
        ))}
      </div>

      <div className="my-4 grid h-[min(46dvh,24rem)] place-items-center">
        {current?.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- es el PNG recién generado, no hay nada que optimizar
          <img
            src={current.url}
            width={f.w}
            height={f.h}
            alt={`Vista previa. ${data.title}: ${data.bars.map((b) => (data.optionsOnly ? b.label : `${b.label} ${fmtPct(b.pct)}`)).join(", ")}`}
            className="h-auto max-h-[min(46dvh,24rem)] w-auto max-w-full rounded-lg border border-line"
          />
        ) : file === null ? (
          <div role="alert" className="grid justify-items-center gap-3 text-center text-sm text-danger">
            No se pudo generar la imagen.
            <button type="button" className="btn btn-alt" onClick={() => setAttempt((n) => n + 1)}>Reintentar</button>
          </div>
        ) : (
          <p className="text-sm text-mute">Preparando tu placa…</p>
        )}
      </div>

      <div role="status">
        {file && notice && (
          <div className="mb-3 flex items-start gap-2 rounded-xl bg-raised p-3 text-sm font-medium">
            <Check size={18} strokeWidth={3} className="mt-0.5 shrink-0 text-ok" aria-hidden />
            <p className="min-w-0 wrap-anywhere">
              {notice.text}{" "}
              {notice.link && <a href={notice.link.href} target="_blank" rel="noopener noreferrer" className="text-link underline underline-offset-4">{notice.link.label}</a>}
            </p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-[auto_1fr] gap-2">
        <button type="button" disabled={!file} onClick={() => file && saveFile(file)} className="btn btn-alt whitespace-nowrap px-3">
          <Download size={16} aria-hidden /> {file === undefined ? "Generando…" : "Descargar PNG"}
        </button>
        <div ref={menu} className="relative">
          <button type="button" disabled={!file} aria-expanded={menuOpen} aria-controls="menu-placa" onClick={() => setMenuOpen((o) => !o)} className="btn btn-main w-full whitespace-nowrap px-2">
            <Share2 size={16} aria-hidden /> Compartir placa <ChevronUp size={16} className={`transition-transform max-[26rem]:hidden ${menuOpen ? "rotate-180" : ""}`} aria-hidden />
          </button>
          <div id="menu-placa" hidden={!menuOpen} role="group" aria-label="Compartir placa en" className="absolute bottom-full right-0 mb-2 grid w-56 rounded-xl border border-line bg-surface p-1.5 shadow-2xl shadow-black/60">
            {NETWORKS.map((n) => (
              <button key={n.id} type="button" className={item} onClick={() => file && void shareTo(n.id, file)}>
                <BrandIcon name={n.id} className="size-5" /> {n.name}
              </button>
            ))}
            <span className="my-1 border-t border-line" aria-hidden />
            <button type="button" className={item} onClick={() => void copyPlate()}><Copy className="size-5" aria-hidden /> Copiar imagen</button>
            <button type="button" className={item} onClick={() => void copyLink()}><Link2 className="size-5" aria-hidden /> Copiar link</button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
