"use client";

import { Check, Copy, ExternalLink, ImageDown } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Phase } from "@/lib/poll-schedule";
import { pollPlate, shareLinks, shareText } from "@/lib/share";
import type { CommunityPoll, VoteStat } from "@/lib/types";
import { BrandIcon } from "./BrandIcon";
import { ShareCardModal } from "./ShareCardModal";

const CONFIGURED = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
const isLocal = (url: string) => /^https?:\/\/(localhost|127\.)/.test(url);
/** NEXT_PUBLIC_SITE_URL, salvo que falte o haya quedado en localhost en el sitio publicado. */
const siteUrl = () => (CONFIGURED && (!isLocal(CONFIGURED) || isLocal(location.origin)) ? CONFIGURED : location.origin);
const never = () => () => {};

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

const ITEM = "group flex min-h-13 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-line text-[11px] font-medium leading-none tracking-tight max-[359px]:text-[9.5px] transition-colors";
const ICON = "size-5 transition-colors";

type Props = {
  poll: CommunityPoll;
  phase: Phase;
  stats: VoteStat[] | null;
  /** Link discreto al detalle; no hace falta en la propia página de la encuesta. */
  showDetail?: boolean;
  /** Acceso discreto a la placa, cuando los resultados no lo muestran ya. */
  showPlate?: boolean;
};

export function SocialShareBar({ poll, phase, stats, showDetail, showPlate }: Props) {
  const path = `/encuestas/${poll.slug}`;
  const url = useSyncExternalStore(never, siteUrl, () => CONFIGURED) + path;
  const links = shareLinks(shareText(poll.question, phase), url);
  const [copied, setCopied] = useState(false);
  const [plate, setPlate] = useState<{ story: boolean; notice?: string } | null>(null);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  async function copy() {
    if (await copyText(url)) setCopied(true);
    else prompt("Copiá el link:", url); // navegadores que no dan acceso al portapapeles
  }

  /** Instagram no tiene link para publicar: se copia el link y se abre la placa vertical, lista para compartir. */
  async function instagram() {
    const ok = await copyText(url);
    setPlate({
      story: true,
      notice: ok
        ? "¡Link copiado y placa lista para subir a tu Historia de Instagram!"
        : "Placa lista para subir a tu Historia de Instagram. El link no se pudo copiar: usá el botón Copiar.",
    });
  }

  return (
    <div className="mt-5 border-t border-line pt-4">
      <div role="group" aria-label="Compartir esta encuesta" className="grid grid-cols-5 gap-1.5 sm:gap-2">
        <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" className={`${ITEM} hover:border-[#25d366] hover:bg-[#25d366]/15`}>
          <BrandIcon name="whatsapp" className={`${ICON} group-hover:text-[#25d366]`} /> WhatsApp
        </a>
        <button type="button" onClick={() => void instagram()} className={`${ITEM} hover:border-[#e1306c] hover:bg-linear-to-tr hover:from-[#f58529]/25 hover:via-[#dd2a7b]/25 hover:to-[#8134af]/25`}>
          <BrandIcon name="instagram" className={`${ICON} group-hover:text-[#e1306c]`} /> Instagram
        </button>
        <a href={links.facebook} target="_blank" rel="noopener noreferrer" className={`${ITEM} hover:border-[#1877f2] hover:bg-[#1877f2]/15`}>
          <BrandIcon name="facebook" className={`${ICON} group-hover:text-[#1877f2]`} /> Facebook
        </a>
        <a href={links.x} target="_blank" rel="noopener noreferrer" aria-label="X (Twitter)" className={`${ITEM} hover:border-ink hover:bg-ink hover:text-bg`}>
          <BrandIcon name="x" className={ICON} /> X
        </a>
        <button type="button" onClick={() => void copy()} className={`${ITEM} hover:border-mute hover:bg-raised`}>
          {copied ? <Check className={`${ICON} text-ok`} strokeWidth={3} aria-hidden /> : <Copy className={ICON} aria-hidden />}
          <span aria-live="polite" className={copied ? "text-ok" : undefined}>{copied ? "¡Copiado!" : "Copiar"}</span>
        </button>
      </div>

      {(showDetail || showPlate) && (
        <div className="mt-1 flex justify-center gap-2 text-mute">
          {showDetail && <Link href={path} className="btn px-3 font-medium hover:text-ink"><ExternalLink size={14} aria-hidden /> Ver detalle</Link>}
          {showPlate && <button type="button" onClick={() => setPlate({ story: false })} className="btn px-3 font-medium hover:text-ink"><ImageDown size={14} aria-hidden /> Placa</button>}
        </div>
      )}

      {plate && <ShareCardModal data={pollPlate(poll, phase, stats)} initialFormat={plate.story ? "story" : "square"} notice={plate.notice} onClose={() => setPlate(null)} />}
    </div>
  );
}
