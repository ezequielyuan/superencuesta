"use client";

import { useEffect, useRef } from "react";
import { TURNSTILE_ACTION, TURNSTILE_SITE_KEY } from "@/lib/turnstile-config";

type Api = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string | undefined;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Api;
  }
}

let loading: Promise<Api> | null = null;
function loadApi() {
  loading ??= new Promise<Api>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile")));
    script.onerror = () => reject(new Error("turnstile"));
    document.head.append(script);
  }).catch((error) => {
    loading = null; // permite reintentar
    throw error;
  });
  return loading;
}

/** Verificación de Cloudflare. Solo se ve si Cloudflare necesita que la persona haga algo. */
export function Turnstile({ onToken, onError }: { onToken: (token: string) => void; onError: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onToken, onError });
  useEffect(() => {
    handlers.current = { onToken, onError };
  });

  useEffect(() => {
    let id: string | undefined;
    let gone = false;
    loadApi()
      .then((api) => {
        if (gone || !box.current) return;
        id = api.render(box.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action: TURNSTILE_ACTION,
          appearance: "interaction-only",
          size: "flexible",
          language: "es",
          theme: document.documentElement.classList.contains("light") ? "light" : "dark",
          "response-field": false,
          callback: (token: string) => handlers.current.onToken(token),
          "expired-callback": () => handlers.current.onToken(""), // se renueva solo
          "error-callback": () => {
            handlers.current.onError();
            return true;
          },
        });
      })
      .catch(() => !gone && handlers.current.onError());
    return () => {
      gone = true;
      if (id) window.turnstile?.remove(id);
    };
  }, []);

  return <div ref={box} />;
}
