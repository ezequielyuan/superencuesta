import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/AdSlot";
import { BannerSlot } from "@/components/BannerSlot";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { SingleCommunityPoll } from "@/components/CommunityPollCard";
import { JsonLd } from "@/components/JsonLd";
import { getCommunityFeed } from "@/lib/data";
import { externalNote, isExternal } from "@/lib/external";
import { fmtWindow, pollPhase } from "@/lib/poll-schedule";
import { breadcrumbLd, graph, pageMeta, questionLd } from "@/lib/seo";

const TITLE = { open: "Votá y mirá los resultados", scheduled: "Fecha y horario de votación", closed: "Resultado final" };

// Las encuestas nuevas se generan en la primera visita, sin un esqueleto intermedio.
export const instant = false;

// Next exige al menos un valor; si todavía no hay encuestas, "sin-encuestas" responde 404.
export async function generateStaticParams() {
  const { polls } = await getCommunityFeed();
  return polls.length ? polls.map((p) => ({ slug: p.slug })) : [{ slug: "sin-encuestas" }];
}

async function find(slug: string) {
  const { polls, at } = await getCommunityFeed();
  return { poll: polls.find((p) => p.slug === slug), at };
}

export async function generateMetadata({ params }: PageProps<"/encuestas/[slug]">): Promise<Metadata> {
  const { poll, at } = await find((await params).slug);
  if (!poll) return {};
  const phase = pollPhase(poll, at);
  const schedule = fmtWindow(poll);
  const description = [
    poll.description,
    isExternal(poll) ? externalNote(poll) : schedule && `Urnas: ${schedule} (hora argentina).`,
    `${phase === "closed" ? "Opciones" : "Votá entre"}: ${poll.options.map((o) => o.label).join(", ")}.`,
  ].filter(Boolean).join(" ");
  return pageMeta({ title: `${poll.question} — ${TITLE[phase]}`, description, path: `/encuestas/${poll.slug}`, ownImage: true });
}

export default async function CommunityPollPage({ params }: PageProps<"/encuestas/[slug]">) {
  const { poll, at } = await find((await params).slug);
  if (!poll) notFound();
  const crumbs = [{ name: "Inicio", path: "/" }, { name: "Encuestas", path: "/encuestas" }, { name: poll.question, path: `/encuestas/${poll.slug}` }];
  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <JsonLd data={graph(breadcrumbLd(crumbs), questionLd(poll))} />
      <Breadcrumbs crumbs={crumbs} />
      <div className="mt-2"><AdSlot slot="top" /></div>
      <SingleCommunityPoll poll={poll} at={at} />
      <Link href="/encuestas" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-link underline underline-offset-4">
        Ver todas las encuestas
      </Link>
      <AdSlot slot="bottom" />
      <BannerSlot slot="bottom" />
    </div>
  );
}
