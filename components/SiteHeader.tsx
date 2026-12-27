import Link from "next/link";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { href: "/#mapa", label: "Mapa 2027" },
  { href: "/#votar", label: "Votación en Vivo" },
  { href: "/encuestas", label: "Encuestas" },
  { href: "/legal#metodologia", label: "Metodología" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-4 pt-2 md:flex-nowrap md:py-2">
        <Link href="/" className="flex min-h-11 items-center gap-2" aria-label="SuperEncuesta, inicio">
          <Logo />
          <span className="tag bg-raised text-link">AR 2027</span>
        </Link>
        <nav aria-label="Principal" className="order-last -mx-2.5 flex min-w-0 basis-full overflow-x-auto [scrollbar-width:none] md:order-none md:mx-0 md:ml-auto md:basis-auto">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="flex min-h-11 shrink-0 items-center px-2.5 text-sm font-medium text-mute hover:text-ink">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto md:ml-0">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
