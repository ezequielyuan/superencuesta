import { Coffee, HandCoins, Heart } from "lucide-react";
import Link from "next/link";
import { getSettings } from "@/lib/data";
import { isHttpUrl } from "@/lib/format";
import { SocialLinks } from "./SocialLinks";

export async function SiteFooter() {
  const { donations } = await getSettings();
  const links = [
    { label: "Cafecito", url: donations.cafecito, Icon: Coffee },
    { label: "Mercado Pago", url: donations.mercadopago, Icon: HandCoins },
    { label: "Ceneka", url: donations.ceneka, Icon: Heart },
  ].filter((l) => isHttpUrl(l.url));

  return (
    <footer className="mt-12 border-t border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 md:grid-cols-2">
        <p className="max-w-prose text-sm text-mute">
          SuperEncuesta reúne encuestas publicadas por consultoras y consultas abiertas a la audiencia. Las votaciones de la
          comunidad no son muestras representativas ni predicen resultados electorales.
        </p>
        <div className="flex flex-col gap-4 md:items-end">
          {links.length > 0 && (
            <div className="flex flex-wrap items-center gap-2" aria-label="Apoyá el proyecto">
              {links.map(({ label, url, Icon }) => (
                <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="btn btn-alt">
                  <Icon size={16} aria-hidden /> {label}
                </a>
              ))}
            </div>
          )}
          <nav aria-label="Legales" className="flex flex-wrap gap-x-5 text-sm text-mute">
            <Link className="py-2 hover:text-ink" href="/legal#metodologia">Metodología</Link>
            <Link className="py-2 hover:text-ink" href="/legal#privacidad">Privacidad</Link>
            <Link className="py-2 hover:text-ink" href="/legal#terminos">Términos</Link>
            <Link className="py-2 hover:text-ink" href="/legal#contacto">Contacto</Link>
          </nav>
        </div>
        <div className="border-t border-line pt-6 md:col-span-2">
          <p className="mb-3 text-sm font-semibold">Seguinos en redes</p>
          <SocialLinks />
        </div>
      </div>
    </footer>
  );
}
