"use client";

import { useEffect, useRef } from "react";

/** Un bloque de AdSense. Las medidas las fija la clase, así el anuncio no mueve la página al cargar. */
export function AdUnit({ client, slot, className }: { client: string; slot: string; className: string }) {
  const requested = useRef(false);
  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    try {
      const w = window as unknown as { adsbygoogle?: object[] };
      (w.adsbygoogle ??= []).push({});
    } catch (e) {
      console.error("adsense", e);
    }
  }, []);
  return <ins className={`adsbygoogle ${className}`} style={{ display: "block" }} data-ad-client={client} data-ad-slot={slot} />;
}
