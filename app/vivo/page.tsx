import type { Metadata } from "next";
import { Suspense } from "react";
import { LiveStage } from "@/components/live/LiveStage";
import { getCommunityFeed, getPolls } from "@/lib/data";

export const metadata: Metadata = {
  title: "Pantalla en vivo",
  description: "Resultados de SuperEncuesta en pantalla limpia para transmisiones.",
  alternates: { canonical: "/vivo" },
  robots: { index: false }, // repite resultados que ya tienen su propia página
};

/** Pantalla para OBS y grabaciones: /vivo?encuesta=slug o /vivo?distrito=CBA. Sin encabezado, pie, banners ni anuncios. De las consultoras muestra solo las presidenciales. */
export default async function LivePage() {
  const [polls, community] = await Promise.all([getPolls(), getCommunityFeed()]);
  return (
    <main className="stage fixed inset-0 overflow-hidden bg-bg text-ink">
      <Suspense>
        <LiveStage polls={polls.filter((p) => p.office_type === "presidente")} community={community.polls} at={community.at} />
      </Suspense>
    </main>
  );
}
