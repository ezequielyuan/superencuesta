import "server-only";
import { districtFromGeo } from "./districts";
import { stripControl } from "./validate";

/**
 * Ubicación aproximada según los headers que agrega Vercel, que pisa cualquier valor enviado por el cliente.
 * En local vienen vacíos y el voto queda sin provincia.
 */
export function readGeo(h: Headers) {
  const country = h.get("x-vercel-ip-country");
  const rawCity = h.get("x-vercel-ip-city");
  let city: string | null = null;
  if (rawCity) {
    try {
      city = decodeURIComponent(rawCity);
    } catch {
      city = rawCity;
    }
  }
  city = city ? stripControl(city).replace(/[<>]/g, "").trim().slice(0, 100) || null : null;
  return { country, city, district_id: districtFromGeo(country, h.get("x-vercel-ip-country-region")) };
}
