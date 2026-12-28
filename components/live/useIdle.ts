"use client";

import { useEffect, useState, type RefObject } from "react";

const IDLE_MS = 3000;
const MENU_MS = 10_000; // con un menú en uso, más tiempo para leer la lista

/** true cuando pasaron 3 segundos sin mouse, toque ni teclado. */
export function useIdle(controls: RefObject<HTMLElement | null>) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let x = -1;
    let y = -1;
    const inUse = () => !!controls.current?.contains(document.activeElement);
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (inUse()) (document.activeElement as HTMLElement).blur();
        setIdle(true);
      }, inUse() ? MENU_MS : IDLE_MS);
    };
    const wake = () => {
      setIdle(false);
      arm();
    };
    const move = (e: PointerEvent) => {
      if (e.clientX === x && e.clientY === y) return; // el navegador repite el evento si cambia lo que hay debajo
      x = e.clientX;
      y = e.clientY;
      wake();
    };
    arm();
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    window.addEventListener("focusin", arm);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      window.removeEventListener("focusin", arm);
    };
  }, [controls]);
  return idle;
}
