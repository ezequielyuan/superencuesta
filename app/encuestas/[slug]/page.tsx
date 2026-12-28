import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BannerSlot } from "@/components/BannerSlot";
import { SingleCommunityPoll } from "@/components/CommunityPollCard";
import { getCommunityFeed } from "@/lib/data";
import { fmtWindow } from "@/lib/poll-schedule";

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
  const { poll } = await find((await params).slug);
  if (!poll) return {};
  const schedule = fmtWindow(poll);
  const description = [
    poll.description,
    schedule && `Urnas: ${schedule} (hora argentina).`,
    `Votá entre: ${poll.options.map((o) => o.label).join(", ")}.`,
  ].filter(Boolean).join(" ");
  const url = `/encuestas/${poll.slug}`;
  return {
    title: poll.question,
    description,
    alternates: { canonical: url },
    openGraph: { title: poll.question, description, url, type: "website", siteName: "SuperEncuesta", locale: "es_AR" },
    twitter: { card: "summary_large_image", title: poll.question, description },
  };
}

export default async function CommunityPollPage({ params }: PageProps<"/encuestas/[slug]">) {
  const { poll, at } = await find((await params).slug);
  if (!poll) notFound();
  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <SingleCommunityPoll poll={poll} at={at} />
      <Link href="/encuestas" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-link underline underline-offset-4">
        Ver todas las encuestas
      </Link>
      <BannerSlot slot="bottom" />
    </div>
  );
}
