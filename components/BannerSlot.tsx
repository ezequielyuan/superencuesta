import { ExternalLink, Play } from "lucide-react";
import { getSettings } from "@/lib/data";
import { isHttpUrl } from "@/lib/format";
import type { BannerSlot as Slot } from "@/lib/types";

/** Banners cargados desde /admin. Si no hay ninguno activo en el espacio, no ocupa lugar. */
export async function BannerSlot({ slot }: { slot: Slot }) {
  const { banners } = await getSettings();
  const items = banners.filter((b) => b.slot === slot && b.is_active && isHttpUrl(b.url));
  if (!items.length) return null;

  return (
    <aside aria-label="Publicidad y canales" className="grid gap-3">
      {items.map((b) => (
        <a
          key={b.id}
          href={b.url}
          target="_blank"
          rel={b.kind === "sponsor" ? "sponsored noopener noreferrer" : "noopener noreferrer"}
          className="card flex items-center gap-4 overflow-hidden p-3 hover:border-mute"
        >
          {isHttpUrl(b.image_url) && (
            // eslint-disable-next-line @next/next/no-img-element -- dominio externo configurable desde el admin
            <img src={b.image_url} alt="" loading="lazy" className="h-16 w-28 shrink-0 rounded-lg object-cover" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-mute">{b.kind === "youtube" ? "En YouTube" : "Publicidad"}</span>
            <span className="block font-semibold">{b.title}</span>
          </span>
          {b.kind === "youtube" ? <Play size={20} aria-hidden /> : <ExternalLink size={18} aria-hidden />}
        </a>
      ))}
    </aside>
  );
}
