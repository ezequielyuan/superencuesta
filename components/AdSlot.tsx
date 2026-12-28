import { getSettings } from "@/lib/data";
import { AdUnit } from "./AdUnit";

const SIZE = { top: "h-[100px] w-full sm:h-[90px]", bottom: "h-[280px] w-full" };

/** Espacio publicitario de alto fijo. Sin un bloque configurado no se muestra: un hueco vacío no suma nada. */
export async function AdSlot({ slot }: { slot: "top" | "bottom" }) {
  const { client, slotTop, slotBottom } = (await getSettings()).adsense;
  const id = slot === "top" ? slotTop : slotBottom;
  if (!client || !id) return null;
  return (
    <aside aria-label="Publicidad" className={`overflow-hidden ${slot === "top" ? "mb-6 min-h-[120px] sm:min-h-[110px]" : "mt-10 min-h-[300px]"}`}>
      <p className="h-5 text-center text-xs text-mute">Publicidad</p>
      <AdUnit client={client} slot={id} className={SIZE[slot]} />
    </aside>
  );
}

/** React lo ubica en el <head>. No se incluye en /vivo ni en el panel. */
export async function AdSenseScript() {
  const { client } = (await getSettings()).adsense;
  if (!client) return null;
  return <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`} crossOrigin="anonymous" />;
}
