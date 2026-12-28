import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BannerSlot } from "@/components/BannerSlot";
import { Explorer } from "@/components/Explorer";
import { getCommunityFeed, getPolls } from "@/lib/data";
import { PROVINCES } from "@/lib/districts";

// Las 24 provincias se prerenderizan: no hace falta un esqueleto para slugs desconocidos (404).
export const instant = false;

export const generateStaticParams = () => PROVINCES.map((p) => ({ slug: p.slug }));

export async function generateMetadata({ params }: PageProps<"/provincia/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = PROVINCES.find((d) => d.slug === slug);
  if (!p) return {};
  return {
    title: `Encuestas presidenciales 2027 en ${p.name}`,
    description: `Últimas encuestas de consultoras y voto de la comunidad para Presidente 2027 en ${p.name}, con ficha técnica completa.`,
    alternates: { canonical: `/provincia/${p.slug}` },
  };
}

export default async function ProvincePage({ params }: PageProps<"/provincia/[slug]">) {
  const { slug } = await params;
  const province = PROVINCES.find((d) => d.slug === slug);
  if (!province) notFound();
  const [polls, feed] = await Promise.all([getPolls(), getCommunityFeed()]);
  const featured = feed.polls.filter((p) => p.is_featured);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="wide mb-6 mt-2 max-w-3xl text-3xl font-extrabold leading-tight sm:text-4xl">
        Encuestas presidenciales 2027 en {province.name}
      </h1>
      <Explorer polls={polls} community={featured[0] ?? null} cards={featured} at={feed.at} initialDistrict={province.id} aside={<BannerSlot slot="sidebar" />} />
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
