import { BannerSlot } from "@/components/BannerSlot";
import { Explorer } from "@/components/Explorer";
import { getCommunityFeed, getPolls } from "@/lib/data";

export default async function HomePage() {
  const [polls, community] = await Promise.all([getPolls(), getCommunityFeed()]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <BannerSlot slot="top" />
      <div className="mb-6 mt-2 max-w-3xl">
        <h1 className="wide text-3xl font-extrabold leading-tight sm:text-5xl">Presidenciales 2027, provincia por provincia</h1>
        <p className="mt-3 text-mute sm:text-lg">Tocá tu provincia para ver qué dicen las consultoras y qué vota la gente.</p>
      </div>
      <Explorer polls={polls} community={community.polls.find((p) => p.is_featured) ?? null} cards={community.polls} at={community.at} aside={<BannerSlot slot="sidebar" />} />
      <div className="mt-10"><BannerSlot slot="bottom" /></div>
    </div>
  );
}
