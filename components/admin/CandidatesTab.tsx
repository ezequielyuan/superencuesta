"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { deleteCandidate, saveCandidate } from "@/app/(panel)/admin/actions";
import type { Candidate } from "@/lib/types";
import { ColorInput, Field, Message } from "./ui";
import { useAction } from "./useAction";

type Draft = Omit<Candidate, "id"> & { id: string | null };

export function CandidatesTab({ candidates }: { candidates: Candidate[] }) {
  const [editing, setEditing] = useState<Draft | null>(null);
  const { pending, message, run } = useAction();
  const next = Math.max(0, ...candidates.map((c) => c.display_order)) + 1;

  return (
    <div className="grid gap-4">
      {editing ? <CandidateForm key={editing.id ?? "nuevo"} initial={editing} onClose={() => setEditing(null)} /> : (
        <button type="button" className="btn btn-main justify-self-start" onClick={() => setEditing({ id: null, name: "", party_coalition: "", color_hex: "#0D9488", display_order: next, is_active: true })}><Plus size={18} aria-hidden /> Agregar candidato</button>
      )}
      <Message message={message} />
      <ul className="divide-y divide-line border-y border-line">
        {candidates.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
            <span className="size-6 shrink-0 rounded-md" style={{ backgroundColor: c.color_hex }} />
            <span className="min-w-40 flex-1">
              <strong>{c.name}</strong>
              {!c.is_active && <span className="tag ml-2 bg-raised text-mute">Inactivo</span>}
              <span className="block text-sm text-mute">{c.party_coalition || "Sin espacio político"}</span>
            </span>
            <button type="button" className="btn btn-alt" onClick={() => setEditing(c)}>Editar</button>
            <button type="button" className="btn text-danger" disabled={pending} onClick={() => confirm(`¿Eliminar a ${c.name}?`) && run(() => deleteCandidate(c.id), "Candidato eliminado.")}>Eliminar</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CandidateForm({ initial, onClose }: { initial: Draft; onClose: () => void }) {
  const [f, setF] = useState(initial);
  const { pending, message, run } = useAction();
  return (
    <form
      className="card grid gap-4 p-4 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveCandidate({ ...f, party_coalition: f.party_coalition ?? "" }), "Candidato guardado.", onClose);
      }}
    >
      <h2 className="text-xl font-bold">{f.id ? "Editar candidato" : "Nuevo candidato"}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre"><input required maxLength={80} className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Espacio político"><input maxLength={80} className="field" value={f.party_coalition ?? ""} onChange={(e) => setF({ ...f, party_coalition: e.target.value })} /></Field>
        <Field label="Color"><ColorInput label="Color" value={f.color_hex} onChange={(color_hex) => setF({ ...f, color_hex })} /></Field>
        <Field label="Orden"><input type="number" className="field" value={f.display_order} onChange={(e) => setF({ ...f, display_order: Number(e.target.value) })} /></Field>
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 accent-[var(--accent)]" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} />
        Activo (aparece al cargar encuestas nuevas)
      </label>
      <Message message={message} />
      <div className="flex gap-2">
        <button className="btn btn-main flex-1" disabled={pending}>{pending ? "Guardando…" : "Guardar"}</button>
        <button type="button" className="btn btn-alt" onClick={onClose}>Cancelar</button>
      </div>
    </form>
  );
}
