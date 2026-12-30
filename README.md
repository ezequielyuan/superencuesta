# SuperEncuesta

Monitor de encuestas a presidente y a gobernador Argentina 2027 y votaciones abiertas de la comunidad.
Next.js (App Router), TypeScript, Tailwind CSS y Supabase.

## Puesta en marcha

1. Copiá `.env.example` a `.env.local` y completá las variables. Las mismas van en Vercel.
2. `npm install`
3. `npm run dev` para desarrollo, `npm run build` y `npm start` para producción.

`VOTE_HASH_SECRET` es una cadena aleatoria larga. Si cambia, los dispositivos que ya votaron podrían volver a hacerlo.

## Administración

El panel `/admin` exige una cuenta de Supabase Auth con `app_metadata.role = "admin"`. Creá el usuario en
Supabase (Authentication > Users) y después ejecutá en el SQL Editor:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}') || '{"role":"admin"}'
where email = 'tu-correo';
```

## Rastreador de encuestas (IA)

Busca notas de los últimos 7 días en Google News, extrae las encuestas a presidente (nacionales, de una provincia o de una ciudad) y a gobernador
o jefe de Gobierno 2027 con la API de Anthropic y las guarda como borradores. Descarta las de intendente y cargos legislativos. Si una nota
trae escenarios para los dos cargos, guarda solo el presidencial.
Nada se publica solo: se revisan y aprueban en `/admin`, en el filtro "Borradores".

- Automático: `.github/workflows/fetch-polls.yml`, a las 11:00 y 21:00 de Argentina. En GitHub (Settings > Secrets and
  variables > Actions) cargá `SITE_URL` (la URL del sitio, sin barra final) y `CRON_SECRET` (el mismo valor que en Vercel).
- Manual: botón "Buscar nuevas encuestas (IA)" del panel, o
  `curl -X POST "$SITE_URL/api/cron/fetch-polls" -H "Authorization: Bearer $CRON_SECRET"`.
- Necesita `ANTHROPIC_API_KEY`, `CRON_SECRET` y `SUPABASE_SERVICE_ROLE_KEY`. `ANTHROPIC_MODEL` es opcional (por defecto, `claude-haiku-5-5`).
- Una nota puntual: botón "Importar con IA (URL / Texto)" del panel (`POST /api/admin/parse-poll`). Completa el formulario y no guarda nada.
- La tabla `tracked_articles` recuerda las notas ya analizadas, así no se pagan dos veces ni vuelve un borrador eliminado.

## Horario de las encuestas de la comunidad

Cada encuesta puede tener etiqueta, apertura y cierre de urnas (`/admin`, pestaña Comunidad), siempre en hora argentina. La API rechaza
los votos fuera de horario y la base lo repite al guardar (`private.enforce_poll_schedule`). Las tarjetas cambian de estado solas.
Una encuesta cerrada sigue visible con su resultado final hasta que se desactiva. Cada una tiene su página en `/encuestas/[slug]`.

## SEO, AdSense y pantalla en vivo

- `lib/site.ts` define la dirección única del sitio (`https://www.superencuesta.online` si falta `NEXT_PUBLIC_SITE_URL`).
- `/ads.txt` y el ID de AdSense se cargan en `/admin`, pestaña Banners y links. El script no se incluye en `/vivo` ni en el panel.
- Si cambia el texto de `/legal`, actualizá la fecha en `lib/legal.ts`.
- `/vivo` es una pantalla limpia para OBS: `/vivo?encuesta=slug`, `/vivo?distrito=CBA` o ambas juntas para filtrar los votos por provincia.

## Compartir en redes

`components/SocialShareBar.tsx` arma los links con `NEXT_PUBLIC_SITE_URL` (si falta, usa el dominio de la página). Instagram no tiene link
para publicar desde la web: el botón copia el link y abre la placa vertical para compartirla o descargarla.

## Protección de la votación

- Ubicación: sale solo de los headers de Vercel (`x-vercel-ip-*`). En local no existen y el voto queda sin provincia.
- Origen propio obligatorio, filtro de User-Agent y campo trampa (`website_url`).
- Cloudflare Turnstile: creá un widget en dash.cloudflare.com > Turnstile con tu dominio y cargá `NEXT_PUBLIC_TURNSTILE_SITE_KEY` y
  `TURNSTILE_SECRET_KEY`. Después hay que volver a desplegar. Sin claves se vota sin este control; con una sola, no se puede votar.
- Un voto por dispositivo y hasta 30 por red en cada encuesta. El límite por red está en la base, en `private.limit_votes_per_ip`.
- Auditoría en `/admin`, pestaña Comunidad: votos por provincia, ciudad y horario.

## Seguridad

- `/api/admin/*` responde 401 sin sesión y 403 sin rol admin (`denyNonAdmin`). Las server actions del panel verifican la sesión y validan con Zod.
- Ingreso: 5 intentos fallidos seguidos desde una red bloquean 15 minutos (`lib/login-guard.ts` y la tabla `login_attempts`).
  Para desbloquear a mano: `delete from public.login_attempts;` en el SQL Editor.
- `site_settings`: el público lee solo las claves listadas en la política "lectura publica". Una clave nueva es privada hasta agregarla ahí.
- Las tablas nuevas no quedan accesibles con la clave pública: hay que activar RLS y dar los permisos a mano en la migración.
- Los headers HTTP están en `next.config.ts`. El sitio no se puede mostrar dentro de un iframe.
- El rastreador trata cada nota como datos no confiables y valida la respuesta de la IA en `lib/poll-tracker/normalize.ts`.

## Estructura

- `lib/poll-tracker`: lectura de noticias, extracción con IA, validación y guardado.
- `app/api/vote`: único punto que escribe votos (service role). Aplica todos los controles de la sección anterior.
- `app/api/results`: conteos agregados por provincia, cacheados 5 segundos en el CDN.
- `components/`: mapa, panel de consultoras, votación, placas y panel admin (`components/admin`).
- `proxy.ts`: protege `/admin` (es el nuevo nombre de `middleware.ts` en Next.js 16).
- `supabase/migrations`: esquema, RLS y datos iniciales.

El mapa usa límites del Instituto Geográfico Nacional, a partir de `argentina-map-react` (MIT).
