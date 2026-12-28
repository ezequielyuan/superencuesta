import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { signOut } from "@/app/(panel)/login/actions";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { fetchCommunityPolls, fetchPolls, fetchSettings } from "@/lib/data";
import { adminClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Administración", robots: { index: false } };

export default function AdminPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="wide text-3xl font-extrabold">Administración</h1>
        <div className="flex gap-2">
          <a href="/vivo" target="_blank" className="btn btn-alt">Pantalla en vivo</a>
          <form action={signOut}><button className="btn btn-alt">Salir</button></form>
        </div>
      </div>
      <Suspense fallback={<p className="mt-8 text-mute">Cargando panel…</p>}>
        <AdminContent />
      </Suspense>
    </div>
  );
}

async function AdminContent() {
  await connection();
  // proxy.ts ya filtró, pero la página vuelve a verificar antes de leer borradores.
  const db = await adminClient();
  if (!db) redirect("/login");
  const at = new Date().getTime();
  const [polls, community, settings, candidates] = await Promise.all([
    fetchPolls(db),
    fetchCommunityPolls(db),
    fetchSettings(db),
    db.from("candidates").select("*").order("display_order").order("name"),
  ]);
  if (candidates.error) throw new Error(candidates.error.message);
  return <AdminTabs polls={polls} community={community} at={at} settings={settings} candidates={candidates.data} />;
}
