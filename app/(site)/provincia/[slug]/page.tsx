import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/AdSlot";
import { BannerSlot } from "@/components/BannerSlot";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Explorer } from "@/components/Explorer";
import { JsonLd } from "@/components/JsonLd";
import { getCommunityFeed, getPolls } from "@/lib/data";
import { PROVINCES } from "@/lib/districts";
import { fmtDate } from "@/lib/format";
import { officeName } from "@/lib/office";
import { breadcrumbLd, datasetLd, graph, pageMeta } from "@/lib/seo";

// Las 24 provincias se prerenderizan: no hace falta un esqueleto para slugs desconocidos (404).
export const instant = false;

export const generateStaticParams = () => PROVINCES.map((p) => ({ slug: p.slug }));

export async function generateMetadata({ params }: PageProps<"/provincia/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = PROVINCES.find((d) => d.slug === slug);
  if (!p) return {};
  const own = (await getPolls()).filter((e) => e.district_id === p.id);
  const [last, ...older] = own.filter((e) => e.office_type === "presidente");
  const governor = own.some((e) => e.office_type === "gobernador") ? ` También, encuestas a ${officeName("gobernador", p.id)} 2027.` : "";
  return pageMeta({
    title: `Encuestas Presidenciales 2027 en ${p.name} — Resultados y Ficha Técnica`,
    description: (last
      ? `Quién lidera las encuestas para Presidente 2027 en ${p.name}. ${older.length ? `${older.length + 1} encuestas publicadas, la última` : "Última encuesta"} de ${last.pollster} (${fmtDate(last.publish_date)}), con ficha técnica y voto de la comunidad.`
      : `Seguimiento de encuestas para Presidente 2027 en ${p.name}: resultados y ficha técnica de cada consultora a medida que se publican, y voto de la comunidad.`) + governor,
    path: `/provincia/${p.slug}`,
  });
}

export default async function ProvincePage({ params }: PageProps<"/provincia/[slug]">) {
  const { slug } = await params;
  const province = PROVINCES.find((d) => d.slug === slug);
  if (!province) notFound();
  const [polls, feed] = await Promise.all([getPolls(), getCommunityFeed()]);
  const path = `/provincia/${province.slug}`;
  const role = officeName("gobernador", province.id);
  const own = polls.filter((p) => p.district_id === province.id);
  const crumbs = [{ name: "Inicio", path: "/" }, { name: province.name, path }];
  const featured = feed.polls.filter((p) => p.is_featured);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <JsonLd
        data={graph(
          breadcrumbLd(crumbs),
          datasetLd({
            name: `Encuestas presidenciales 2027 en ${province.name}`,
            description: `Encuestas de intención de voto para Presidente 2027 en ${province.name}, publicadas por consultoras, con fecha, cantidad de casos, margen de error, metodología y fuente de cada una.`,
            path,
            place: `${province.name}, Argentina`,
            polls: own.filter((p) => p.office_type === "presidente"),
          }),
          datasetLd({
            name: `Encuestas a ${role} 2027 en ${province.name}`,
            description: `Encuestas de intención de voto a ${role} 2027 en ${province.name}, con la ficha técnica de cada consultora.`,
            path,
            place: `${province.name}, Argentina`,
            polls: own.filter((p) => p.office_type === "gobernador"),
            office: "gobernador",
          }),
        )}
      />
      <Breadcrumbs crumbs={crumbs} />
      <h1 className="wide mb-6 mt-2 max-w-3xl text-3xl font-extrabold leading-tight sm:text-4xl">
        Encuestas a Presidente y {role} 2027 en {province.name}
      </h1>
      <AdSlot slot="top" />
      <Explorer polls={polls} community={featured[0] ?? null} cards={featured} at={feed.at} initialDistrict={province.id} aside={<BannerSlot slot="sidebar" />} />
      <AdSlot slot="bottom" />
      <nav aria-label="Otras provincias" className="mt-12 border-t border-line pt-6">
        <h2 className="text-lg font-bold">Otras provincias</h2>
        <ul className="mt-2 flex flex-wrap gap-x-5">
          {PROVINCES.filter((p) => p.id !== province.id).map((p) => (
            <li key={p.id}>
              <Link href={`/provincia/${p.slug}`} className="inline-flex min-h-11 items-center text-sm text-mute hover:text-ink">{p.name}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
