"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

const subscribe = (cb: () => void) => {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => mo.disconnect();
};
const isLight = () => document.documentElement.classList.contains("light");

export function ThemeToggle() {
  const light = useSyncExternalStore(subscribe, isLight, () => false);
  const toggle = () => {
    document.documentElement.classList.toggle("light", !light);
    try {
      localStorage.setItem("se_theme", light ? "dark" : "light");
    } catch {}
  };
  return (
    <button type="button" onClick={toggle} className="btn btn-alt w-11 shrink-0 px-0" aria-label={light ? "Usar tema oscuro" : "Usar tema claro"}>
      {light ? <Moon size={18} aria-hidden /> : <Sun size={18} aria-hidden />}
    </button>
  );
}
