import Link from "next/link";
import type { Crumb } from "@/lib/seo";

/** Migas visibles, las mismas que se declaran en los datos estructurados. */
export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav aria-label="Ruta de navegación" className="text-sm text-mute">
      <ol className="flex min-w-0 items-center gap-2">
        {crumbs.map((c, i) => (
          <li key={c.path} className={`flex items-center gap-2 ${i === crumbs.length - 1 ? "min-w-0" : "shrink-0"}`}>
            {i > 0 && <span aria-hidden>/</span>}
            {i === crumbs.length - 1 ? (
              <span aria-current="page" className="truncate">{c.name}</span>
            ) : (
              <Link href={c.path} className="inline-flex min-h-11 items-center hover:text-ink">{c.name}</Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
