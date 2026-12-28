"use client";

import { useSyncExternalStore } from "react";

// Un solo reloj para todas las tarjetas, corregido una vez con la hora del servidor.
let now = 0;
let offset = 0;
let synced = false;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

const read = () => Math.floor((Date.now() + offset) / 1000) * 1000;
function tick() {
  now = read();
  listeners.forEach((l) => l());
}

async function sync() {
  synced = true;
  try {
    const sent = Date.now();
    const res = await fetch("/api/time", { cache: "no-store" });
    const server = ((await res.json()) as { now: number }).now;
    const diff = server - (sent + Date.now()) / 2;
    if (Math.abs(diff) > 2000) {
      offset = diff;
      tick();
    }
  } catch {
    synced = false; // sin conexión: se usa el reloj del dispositivo y se reintenta más tarde
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    now = read();
    timer = setInterval(tick, 1000);
    if (!synced) void sync();
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

/** Hora actual, segundo a segundo. `initial` es la hora con la que se generó la página. */
export const useNow = (initial: number) => useSyncExternalStore(subscribe, () => (now ||= read()), () => initial);
