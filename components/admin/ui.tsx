import type { ReactNode } from "react";

export function Message({ message }: { message: { ok: boolean; text: string } | null }) {
  if (!message) return null;
  return (
    <p role={message.ok ? "status" : "alert"} className={`rounded-xl bg-raised p-3 text-sm font-medium ${message.ok ? "text-ok" : "text-danger"}`}>
      {message.text}
    </p>
  );
}

export function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`grid content-start gap-1 text-sm text-mute ${className}`}>
      {label}
      {children}
    </label>
  );
}

export function ColorInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <input type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-11 w-12 shrink-0 rounded-xl border border-line bg-bg p-1" />
  );
}
