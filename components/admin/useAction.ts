"use client";

import { useState, useTransition } from "react";
import type { Result } from "@/app/(panel)/admin/actions";

/** Ejecuta una server action mostrando estado y errores. El panel se refresca solo (updateTag). */
export function useAction() {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (action: () => Promise<Result>, okText: string, onOk?: () => void) =>
    start(async () => {
      try {
        const r = await action();
        setMessage(r.ok ? { ok: true, text: okText } : { ok: false, text: r.error });
        if (r.ok) onOk?.();
      } catch {
        setMessage({ ok: false, text: "No hay conexión. Probá de nuevo." });
      }
    });
  return { pending, message, run };
}
