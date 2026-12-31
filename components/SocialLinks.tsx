import { SOCIAL_LINKS } from "@/lib/social";
import { BrandIcon } from "./BrandIcon";

/** Redes oficiales, con ícono y nombre. */
export function SocialLinks({ className = "" }: { className?: string }) {
  return (
    <ul aria-label="Nuestras redes" className={`flex flex-wrap gap-2 ${className}`}>
      {SOCIAL_LINKS.map(({ icon, name, url }) => (
        <li key={url}>
          <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-alt px-3">
            <BrandIcon name={icon} className="size-5 shrink-0" /> {name}
          </a>
        </li>
      ))}
    </ul>
  );
}
