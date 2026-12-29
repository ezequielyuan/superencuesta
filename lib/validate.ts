import { z } from "zod";

/** Etiquetas HTML o enlaces ejecutables. "<3%" es válido: después de "<" tiene que venir una letra, "/", "!" o "?". */
export const hasMarkup = (s: string) => /<\s*[a-z/!?]|javascript\s*:/i.test(s);

/** Saca caracteres de control, salvo tabulaciones y saltos de línea. */
export const stripControl = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");

const guid = z.guid();
export const isUuid = (v: unknown): v is string => guid.safeParse(v).success;
