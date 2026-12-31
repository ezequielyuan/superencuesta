import type { Metadata } from "next";
import { AdSlot } from "@/components/AdSlot";
import { BannerSlot } from "@/components/BannerSlot";
import { Explorer } from "@/components/Explorer";
import { JsonLd } from "@/components/JsonLd";
import { SocialLinks } from "@/components/SocialLinks";
import { getCommunityFeed, getPolls } from "@/lib/data";
import { datasetLd, graph, pageMeta, websiteLd } from "@/lib/seo";

const TITLE = "SuperEncuesta | Encuestas presidenciales Argentina 2027";
export const metadata: Metadata = {
  ...pageMeta({
    title: TITLE,
    description: "Mapa interactivo con las encuestas presidenciales Argentina 2027 por provincia, ficha técnica de cada consultora y votación en vivo de la comunidad.",
    path: "/",
  }),
  title: { absolute: TITLE },
};

export default async function HomePage() {
  const [polls, community] = await Promise.all([getPolls(), getCommunityFeed()]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <JsonLd
        data={graph(
          websiteLd(),
          datasetLd({
            name: "Monitor de Encuestas Presidenciales Argentina 2027",
            description: "Recopilación de encuestas de intención de voto para la elección presidencial argentina de 2027, a nivel nacional y por provincia, con la ficha técnica de cada consultora: fecha, cantidad de casos, margen de error, metodología y fuente.",
            path: "/",
            place: "Argentina",
            polls: polls.filter((p) => p.office_type === "presidente"),
          }),
          datasetLd({
            name: "Monitor de Encuestas a Gobernador Argentina 2027",
            description: "Recopilación de encuestas de intención de voto a gobernador y jefe de gobierno para 2027, por provincia, con la ficha técnica de cada consultora.",
            path: "/",
            place: "Argentina",
            polls: polls.filter((p) => p.office_type === "gobernador"),
            office: "gobernador",
          }),
        )}
      />
      <BannerSlot slot="top" />
      <div className="mb-6 mt-2 max-w-3xl">
        <h1 className="wide text-3xl font-extrabold leading-tight sm:text-5xl">Presidenciales 2027, provincia por provincia</h1>
        <p className="mt-3 text-mute sm:text-lg">Tocá tu provincia para ver qué dicen las consultoras y qué vota la gente.</p>
      </div>
      <AdSlot slot="top" />
      <Explorer polls={polls} community={community.polls.find((p) => p.is_featured) ?? null} cards={community.polls} at={community.at} aside={<BannerSlot slot="sidebar" />} />
      <section aria-labelledby="redes" className="mt-12 rounded-2xl border-2 border-accent bg-surface p-4 sm:p-6">
        <h2 id="redes" className="wide mb-4 text-xl font-extrabold sm:text-2xl">Seguinos en nuestras redes oficiales</h2>
        <SocialLinks className="grid grid-cols-1 min-[26rem]:grid-cols-2 lg:grid-cols-3" />
      </section>
      <AdSlot slot="bottom" />
      <div className="mt-10"><BannerSlot slot="bottom" /></div>
    </div>
  );
}
