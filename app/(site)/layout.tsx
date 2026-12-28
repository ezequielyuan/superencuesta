import type { ReactNode } from "react";
import { AdSenseScript } from "@/components/AdSlot";
import { SiteShell } from "@/components/SiteShell";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AdSenseScript />
      <SiteShell>{children}</SiteShell>
    </>
  );
}
