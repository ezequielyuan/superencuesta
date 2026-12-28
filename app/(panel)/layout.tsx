import type { ReactNode } from "react";
import { SiteShell } from "@/components/SiteShell";

export default function PanelLayout({ children }: { children: ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
