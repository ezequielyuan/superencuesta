"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { updateCommunityContent } from "@/app/(panel)/admin/actions";
import { isExternal } from "@/lib/external";
import type { CommunityPoll } from "@/lib/types";
import { BadgeField } from "./ScheduleFields";
import { ColorInput, Field, Message } from "./ui";
import { useAction } from "./useAction";

/** Corrige textos y colores de una encuesta. Las opciones conservan su id, y con él sus votos. */
export function EditPollDialog({ poll, onClose }: { poll: CommunityPoll; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [question, setQuestion] = useState(poll.question);
  const [description, setDescription] = useState(poll.description ?? "");
  const [badge, setBadge] = useState(poll.badge_label ?? "");
  const [options, setOptions] = useState(() => poll.options.map((o) => ({ id: o.id, label: o.label, color_hex: o.color })));
  const { pending, message, run } = useAction();
  const setOpt = (id: string, patch: { label?: string; color_hex?: string }) => setOptions(options.map((o) => (o.id === id ? { ...o, ...patch } : o)));

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="editar-encuesta-titulo" className="m-auto w-[min(94vw,36rem)] rounded-2xl border border-line bg-surface p-4 text-ink backdrop:bg-black/70 sm:p-6">
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => updateCommunityContent({ id: poll.id, question, description, badge_label: badge, options }), "Encuesta guardada.", onClose);
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="editar-encuesta-titulo" className="text-xl font-bold">Editar encuesta</h2>
          <button type="button" onClick={onClose} className="btn w-11 px-0" aria-label="Cerrar"><X size={20} aria-hidden /></button>
        </div>
        <Field label="Pregunta"><input required maxLength={200} className="field" value={question} onChange={(e) => setQuestion(e.target.value)} /></Field>
        <Field label="Descripción (opcional)"><textarea rows={3} maxLength={500} className="field py-2" value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <BadgeField value={badge} onChange={setBadge} />
        <fieldset className="grid gap-2">
          <legend className="mb-2 font-semibold">Opciones</legend>
          {options.map((o, i) => (
            <div key={o.id} className="flex gap-2">
              <ColorInput label={`Color de la opción ${i + 1}`} value={o.color_hex} onChange={(color_hex) => setOpt(o.id, { color_hex })} />
              <input required aria-label={`Opción ${i + 1}`} maxLength={80} className="field" value={o.label} onChange={(e) => setOpt(o.id, { label: e.target.value })} />
            </div>
          ))}
        </fieldset>
        <p className="text-sm text-mute">{isExternal(poll) ? "Los porcentajes y el total de votos no cambian. Para corregirlos, eliminá la encuesta y volvé a importarla." : "Los votos ya emitidos se conservan: cada opción mantiene los suyos aunque le cambies el nombre."} El link de la encuesta tampoco cambia.</p>
        <Message message={message} />
        <div className="flex gap-2">
          <button className="btn btn-main flex-1" disabled={pending}>{pending ? "Guardando…" : "Guardar cambios"}</button>
          <button type="button" className="btn btn-alt" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </dialog>
  );
}
