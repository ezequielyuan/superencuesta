import { SOCIAL_LINKS } from "@/lib/social";
import { BrandIcon } from "./BrandIcon";

/** Redes oficiales, con ícono y nombre. `className` define la disposición: fila que se acomoda sola o grilla. */
export function SocialLinks({ className = "flex flex-wrap" }: { className?: string }) {
  return (
    <ul aria-label="Nuestras redes oficiales" className={`gap-2 ${className}`}>
      {SOCIAL_LINKS.map(({ icon, name, url, tile }) => (
        <li key={url}>
          <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-alt w-full justify-start pl-1.5 pr-4">
            <span className={`grid size-8 shrink-0 place-items-center rounded-lg text-white ring-1 ring-white/25 ${tile}`}>
              <BrandIcon name={icon} className="size-4.5" />
            </span>
            {name}
          </a>
        </li>
      ))}
    </ul>
  );
}
