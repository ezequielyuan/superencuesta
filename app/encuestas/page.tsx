import type { Metadata } from "next";
import Link from "next/link";
import { BannerSlot } from "@/components/BannerSlot";
import { StandaloneCommunityPoll } from "@/components/CommunityPollCard";
import { getCommunityPolls, getPolls } from "@/lib/data";
import { DISTRICT_BY_ID, districtName } from "@/lib/districts";
import { fmtDate, fmtInt, fmtPct } from "@/lib/format";
import { leaderOf, pollBars } from "@/lib/results";

export const metadata: Metadata = {
  title: "Todas las encuestas",
  description: "Votá en las encuestas de la comunidad y consultá el archivo de encuestas presidenciales 2027 de consultoras.",
  alternates: { canonical: "/encuestas" },
};

export default async function PollsPage() {
  const [community, polls] = await Promise.all([getCommunityPolls(), getPolls()]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="wide mt-2 text-3xl font-extrabold sm:text-4xl">Encuestas</h1>
      <BannerSlot slot="top" />

      <section className="mt-6" aria-labelledby="comunidad">
        <h2 id="comunidad" className="mb-4 text-xl font-bold">Votá en la comunidad</h2>
        {community.length ? (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            {community.map((p) => (
              <div key={p.id} id={p.slug}><StandaloneCommunityPoll poll={p} /></div>
            ))}
          </div>
        ) : (
          <p className="text-mute">No hay votaciones abiertas en este momento.</p>
        )}
      </section>

      <section className="mt-12" aria-labelledby="archivo">
        <h2 id="archivo" className="mb-2 text-xl font-bold">Archivo de consultoras</h2>
        {polls.length ? (
          <ul className="divide-y divide-line border-y border-line">
            {polls.map((p) => {
              const leader = leaderOf(pollBars(p));
              const href = p.district_id === "NAC" ? "/#mapa" : `/provincia/${DISTRICT_BY_ID[p.district_id]?.slug}`;
              return (
                <li key={p.id}>
                  <Link href={href} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 hover:bg-surface">
                    <span>
                      <span className="block font-semibold">{districtName(p.district_id)}, {p.pollster}</span>
                      <span className="block text-sm text-mute">
                        {[fmtDate(p.publish_date), p.sample_size && `${fmtInt(p.sample_size)} casos`, p.title].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {leader && (
                      <span className="flex items-center gap-2 text-sm">
                        <span className="size-3 rounded-sm" style={{ backgroundColor: leader.color }} />
                        {leader.label} <strong className="tabular-nums">{fmtPct(leader.pct)}</strong>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-mute">Todavía no hay encuestas publicadas.</p>
        )}
      </section>
    </div>
  );
}
