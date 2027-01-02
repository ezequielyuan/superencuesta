"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { importExternalPoll } from "@/app/(panel)/admin/actions";
import { toArgentinaInput } from "@/lib/poll-schedule";
import { BadgeField } from "./ScheduleFields";
import { ColorInput, Field, Message } from "./ui";
import { useAction } from "./useAction";

const NETWORKS = {
  x: { name: "X", source: "Encuesta en X (@SuperEncuestaAR)", badge: "ENCUESTA EN X", url: "https://x.com/SuperEncuestaAR/status/…" },
  instagram: { name: "Instagram", source: "Encuesta en Instagram (@superencuesta)", badge: "ENCUESTA EN INSTAGRAM", url: "https://www.instagram.com/p/…" },
} as const;
type Network = keyof typeof NETWORKS;

const toNumber = (s: string) => Number(s.trim().replace(",", ".")) || 0;

/** Carga a mano el resultado final de una encuesta hecha en redes. Se publica ya cerrada. */
export function ImportClosedForm({ palette, onClose }: { palette: string[]; onClose: () => void }) {
  const [network, setNetwork] = useState<Network>("x");
  const [question, setQuestion] = useState("");
  const [source, setSource] = useState<string>(NETWORKS.x.source);
  const [badge, setBadge] = useState<string>(NETWORKS.x.badge);
  const [url, setUrl] = useState("");
  const [total, setTotal] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [options, setOptions] = useState([0, 1].map((i) => ({ label: "", color_hex: palette[i], percentage: "" })));
  const { pending, message, run } = useAction();
  const setOpt = (i: number, patch: Partial<(typeof options)[number]>) => setOptions(options.map((o, j) => (j === i ? { ...o, ...patch } : o)));
  const sum = options.reduce((n, o) => n + toNumber(o.percentage), 0);

  /** Cambia la fuente y la etiqueta sugeridas, sin pisar lo que se haya escrito a mano. */
  function pick(next: Network) {
    if (source === NETWORKS[network].source) setSource(NETWORKS[next].source);
    if (badge === NETWORKS[network].badge) setBadge(NETWORKS[next].badge);
    setNetwork(next);
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => importExternalPoll({ question, source, url, badge_label: badge, total_votes: total, ends_at: endsAt, options }), "Resultado publicado.", onClose);
      }}
    >
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Red social">
        {(Object.keys(NETWORKS) as Network[]).map((k) => (
          <button key={k} type="button" aria-pressed={network === k} onClick={() => pick(k)} className={`btn ${network === k ? "btn-main" : "btn-alt"}`}>{NETWORKS[k].name}</button>
        ))}
      </div>
      <Field label="Pregunta"><input required maxLength={200} className="field" value={question} onChange={(e) => setQuestion(e.target.value)} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Fuente"><input required maxLength={80} className="field" value={source} onChange={(e) => setSource(e.target.value)} /></Field>
        <div className="grid"><BadgeField value={badge} onChange={setBadge} /></div>
      </div>
      <Field label="Link al post (opcional)"><input type="url" maxLength={1000} className="field" placeholder={NETWORKS[network].url} value={url} onChange={(e) => setUrl(e.target.value)} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Total de votos"><input required inputMode="numeric" pattern="[0-9]{1,8}" title="Solo números, sin puntos" className="field" placeholder="843" value={total} onChange={(e) => setTotal(e.target.value)} /></Field>
        <Field label="Fecha de cierre (hora argentina)">
          <input required type="datetime-local" className="field" value={endsAt} onFocus={(e) => { e.target.max = toArgentinaInput(Date.now()); }} onChange={(e) => setEndsAt(e.target.value)} />
        </Field>
      </div>
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-semibold">Opciones y porcentajes</legend>
        {options.map((o, i) => (
          <div key={i} className="flex gap-2">
            <ColorInput label={`Color de la opción ${i + 1}`} value={o.color_hex} onChange={(color_hex) => setOpt(i, { color_hex })} />
            <input required aria-label={`Opción ${i + 1}`} maxLength={80} className="field min-w-0 flex-1" value={o.label} onChange={(e) => setOpt(i, { label: e.target.value })} />
            <input required inputMode="decimal" aria-label={`Porcentaje de la opción ${i + 1}`} placeholder="%" className="field w-20 shrink-0 text-right" value={o.percentage} onChange={(e) => setOpt(i, { percentage: e.target.value })} />
            {options.length > 2 && <button type="button" className="btn w-11 shrink-0 px-0 text-danger" aria-label={`Quitar opción ${i + 1}`} onClick={() => setOptions(options.filter((_, j) => j !== i))}><Trash2 size={18} aria-hidden /></button>}
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" className="btn btn-alt" onClick={() => setOptions([...options, { label: "", color_hex: palette[options.length % palette.length], percentage: "" }])}><Plus size={16} aria-hidden /> Agregar opción</button>
          <p className="text-sm tabular-nums text-mute">Suma: {sum.toLocaleString("es-AR", { maximumFractionDigits: 2 })}%</p>
        </div>
      </fieldset>
      <p className="text-sm text-mute">Se publica cerrada, con su placa lista para descargar. Después vas a poder corregir los textos y colores; para cambiar los números, eliminala y volvé a cargarla.</p>
      <Message message={message} />
      <div className="flex gap-2">
        <button className="btn btn-main flex-1" disabled={pending}>{pending ? "Publicando…" : "Publicar resultado"}</button>
        <button type="button" className="btn btn-alt" onClick={onClose}>Cancelar</button>
      </div>
    </form>
  );
}
