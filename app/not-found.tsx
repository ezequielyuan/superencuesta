import { SiteShell } from "@/components/SiteShell";
import NotFound from "./(site)/not-found";

/** Direcciones que no existen: quedan fuera de los grupos, así que suman el encabezado y el pie. */
export default function RootNotFound() {
  return <SiteShell><NotFound /></SiteShell>;
}
