"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { saveSettings } from "@/app/(panel)/admin/actions";
import type { Banner, SiteSettings } from "@/lib/types";
import { Field, Message } from "./ui";
import { useAction } from "./useAction";

const DONATIONS = [["cafecito", "Cafecito"], ["mercadopago", "Mercado Pago"], ["ceneka", "Ceneka"]] as const;

export function SettingsTab({ settings }: { settings: SiteSettings }) {
  const [f, setF] = useState(settings);
  const { pending, message, run } = useAction();
  const setBanner = (i: number, patch: Partial<Banner>) => setF({ ...f, banners: f.banners.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  const add = () =>
    setF({ ...f, banners: [...f.banners, { id: `b${Date.now()}`, kind: "youtube", title: "", url: "", image_url: "", slot: "sidebar", is_active: true }] });

  return (
    <form
      className="grid gap-8"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveSettings(f), "Cambios guardados. Ya se ven en el sitio.");
      }}
    >
      <section className="grid gap-4">
        <h2 className="text-xl font-bold">Banners</h2>
        {!f.banners.length && <p className="text-sm text-mute">No hay banners. Mientras no agregues uno, el espacio no se muestra.</p>}
        {f.banners.map((b, i) => (
          <div key={b.id} className="card grid gap-3 p-4 sm:grid-cols-2">
            <Field label="Tipo">
              <select className="field" value={b.kind} onChange={(e) => setBanner(i, { kind: e.target.value as Banner["kind"] })}>
                <option value="youtube">YouTube</option><option value="sponsor">Sponsor</option>
              </select>
            </Field>
            <Field label="Ubicación">
              <select className="field" value={b.slot} onChange={(e) => setBanner(i, { slot: e.target.value as Banner["slot"] })}>
                <option value="top">Arriba de todo</option><option value="sidebar">Debajo del panel</option><option value="bottom">Al final</option>
              </select>
            </Field>
            <Field label="Título"><input required className="field" value={b.title} onChange={(e) => setBanner(i, { title: e.target.value })} /></Field>
            <Field label="Link"><input required type="url" placeholder="https://" className="field" value={b.url} onChange={(e) => setBanner(i, { url: e.target.value })} /></Field>
            <Field label="Imagen (link, opcional)" className="sm:col-span-2"><input type="url" placeholder="https://" className="field" value={b.image_url} onChange={(e) => setBanner(i, { image_url: e.target.value })} /></Field>
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 accent-[var(--accent)]" checked={b.is_active} onChange={(e) => setBanner(i, { is_active: e.target.checked })} /> Activo
            </label>
            <button type="button" className="btn justify-self-end text-danger" onClick={() => setF({ ...f, banners: f.banners.filter((_, j) => j !== i) })}>Quitar</button>
          </div>
        ))}
        <button type="button" className="btn btn-alt justify-self-start" onClick={add}><Plus size={16} aria-hidden /> Agregar banner</button>
      </section>

      <section className="grid gap-4">
        <h2 className="text-xl font-bold">Donaciones y contacto</h2>
        {DONATIONS.map(([k, label]) => (
          <Field key={k} label={label}>
            <input type="url" placeholder="https://" className="field" value={f.donations[k]} onChange={(e) => setF({ ...f, donations: { ...f.donations, [k]: e.target.value } })} />
          </Field>
        ))}
        <Field label="Correo de contacto (se publica en /legal)">
          <input type="email" className="field" value={f.contactEmail} onChange={(e) => setF({ ...f, contactEmail: e.target.value })} />
        </Field>
      </section>

      <section className="grid gap-4">
        <h2 className="text-xl font-bold">Google AdSense</h2>
        <Field label="Contenido de ads.txt (Google AdSense)">
          <textarea rows={4} maxLength={20000} spellCheck={false} className="field py-2 font-mono text-sm" placeholder="google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0" value={f.adsTxt} onChange={(e) => setF({ ...f, adsTxt: e.target.value })} />
          <span>Se publica en /ads.txt.</span>
        </Field>
        <Field label="Script / ID de Google AdSense (ca-pub-...)">
          <input spellCheck={false} className="field" placeholder="ca-pub-0000000000000000" value={f.adsense.client} onChange={(e) => setF({ ...f, adsense: { ...f.adsense, client: e.target.value } })} />
          <span>Podés pegar el script completo: se guarda solo el ID. Vacío, el sitio no carga nada de Google.</span>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ID del bloque de arriba (opcional)">
            <input spellCheck={false} className="field" placeholder="1234567890" value={f.adsense.slotTop} onChange={(e) => setF({ ...f, adsense: { ...f.adsense, slotTop: e.target.value } })} />
          </Field>
          <Field label="ID del bloque de abajo (opcional)">
            <input spellCheck={false} className="field" placeholder="1234567890" value={f.adsense.slotBottom} onChange={(e) => setF({ ...f, adsense: { ...f.adsense, slotBottom: e.target.value } })} />
          </Field>
        </div>
        <p className="text-sm text-mute">Con el ID de un bloque se reserva su espacio, de alto fijo, arriba o debajo del mapa y las encuestas. Google da esos números al crear un bloque de anuncios.</p>
      </section>

      <Message message={message} />
      <button className="btn btn-main" disabled={pending}>{pending ? "Guardando…" : "Guardar cambios"}</button>
    </form>
  );
}
