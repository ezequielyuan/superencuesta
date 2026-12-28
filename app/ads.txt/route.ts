import { getSettings } from "@/lib/data";

/** Se edita en /admin, pestaña Banners y links. */
export async function GET() {
  const { adsTxt } = await getSettings();
  return new Response(`${adsTxt || "# ads.txt pendiente de configurar en /admin"}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
