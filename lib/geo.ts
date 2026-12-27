import "server-only";
import { districtFromGeo } from "./districts";

/** Ubicación aproximada según los headers que agrega Vercel (vacíos en local). */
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
  return { country, city, district_id: districtFromGeo(country, h.get("x-vercel-ip-country-region")) };
}
