"use client";

import { useState } from "react";
import type { Candidate, CommunityPoll, Poll, SiteSettings } from "@/lib/types";
import { CandidatesTab } from "./CandidatesTab";
import { CommunityTab } from "./CommunityTab";
import { PollsTab } from "./PollsTab";
import { SettingsTab } from "./SettingsTab";

const TABS = ["Encuestas 2027", "Comunidad", "Candidatos", "Banners y links"] as const;

type Props = { polls: Poll[]; community: CommunityPoll[]; at: number; candidates: Candidate[]; settings: SiteSettings };

export function AdminTabs({ polls, community, at, candidates, settings }: Props) {
  const [tab, setTab] = useState(0);
  const panels = [
    <PollsTab key="p" polls={polls} candidates={candidates} />,
    <CommunityTab key="c" polls={community} at={at} />,
    <CandidatesTab key="k" candidates={candidates} />,
    <SettingsTab key="s" settings={settings} />,
  ];
  return (
    <>
      <div role="tablist" aria-label="Secciones" className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-raised p-1 sm:grid-cols-4">
        {TABS.map((t, i) => (
          <button key={t} type="button" role="tab" id={`tab-${i}`} aria-controls={`panel-${i}`} aria-selected={tab === i} onClick={() => setTab(i)} className={`btn px-2 ${tab === i ? "btn-main" : "text-mute hover:text-ink"}`}>
            {t}
          </button>
        ))}
      </div>
      {/* Los paneles quedan montados para no perder un formulario a medio cargar */}
      {panels.map((p, i) => (
        <div key={i} role="tabpanel" id={`panel-${i}`} aria-labelledby={`tab-${i}`} hidden={tab !== i} className="mt-6">
          {p}
        </div>
      ))}
    </>
  );
}
