import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getSettings } from "@/lib/data";

export const metadata: Metadata = {
  title: "Metodología, privacidad y términos",
  description: "Cómo funciona SuperEncuesta, qué datos procesa al votar, uso de cookies y publicidad, y condiciones de uso.",
  alternates: { canonical: "/legal" },
};

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-10 grid gap-3 leading-relaxed [&_a]:text-link [&_a]:underline [&_h3]:mt-3 [&_h3]:font-bold [&_ul]:grid [&_ul]:list-disc [&_ul]:gap-1.5 [&_ul]:pl-5">
      <h2 className="wide text-2xl font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

export default async function LegalPage() {
  const { contactEmail } = await getSettings();
  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="wide mt-2 text-3xl font-extrabold sm:text-4xl">Metodología, privacidad y términos</h1>

      <Section id="metodologia" title="Metodología">
        <h3>Encuestas de consultoras</h3>
        <p>
          Mostramos encuestas hechas por terceros, con su ficha técnica: consultora, fecha, cantidad de casos, margen de error,
          metodología y enlace a la fuente cuando está disponible. El mapa usa la encuesta más reciente cargada para cada provincia.
          Las encuestas marcadas como datos de muestra son ficticias y solo sirven para probar la plataforma.
        </p>
        <h3>Votación de la comunidad</h3>
        <p>
          Es una consulta abierta: participa quien quiere, no una muestra elegida al azar. Por eso no representa a la población ni
          predice un resultado electoral. No aplicamos ponderaciones: los porcentajes son votos sobre el total del filtro elegido.
        </p>
        <h3>Un voto por dispositivo</h3>
        <p>
          Aceptamos un voto por dispositivo y hasta diez por conexión a internet en cada encuesta, y filtramos los envíos automatizados.
          Estos controles reducen los votos repetidos, pero ningún sistema sin registro es infalible. También pueden frenar a personas
          distintas que comparten la misma conexión.
        </p>
        <h3>Ubicación</h3>
        <p>
          La provincia se estima a partir de la conexión y no se puede elegir. Con datos móviles o VPN puede no coincidir con el lugar
          real. Los votos sin provincia detectada cuentan solo en el total general.
        </p>
      </Section>

      <Section id="privacidad" title="Privacidad">
        <p>No pedimos nombre, documento, correo ni teléfono para votar. Al votar guardamos:</p>
        <ul>
          <li>La opción elegida.</li>
          <li>La provincia, la ciudad y el país aproximados que nuestro proveedor de alojamiento estima a partir de tu conexión. No usamos GPS.</li>
          <li>
            Dos códigos irreversibles: uno del dispositivo (características del navegador, dirección IP y tipo de navegador) y otro de
            la dirección IP. Sirven para impedir votos repetidos y automatizados. No guardamos tu IP en texto legible.
          </li>
          <li>La fecha y hora del voto.</li>
        </ul>
        <p>
          Usamos la ubicación para estadísticas y para detectar votos irregulares. Publicamos únicamente totales por provincia, nunca
          votos individuales, y no vendemos estos datos. Como no guardamos tu identidad, no podemos vincular un voto con una persona.
        </p>
        <h3>Verificación contra bots</h3>
        <p>
          Al votar podemos usar Cloudflare Turnstile para comprobar que no seas un programa automático. Cloudflare recibe tu dirección IP
          y datos técnicos del navegador. Podés leer su{" "}
          <a href="https://www.cloudflare.com/privacypolicy/" rel="noopener noreferrer" target="_blank">política de privacidad</a>.
        </p>
        <h3>Cookies y almacenamiento local</h3>
        <ul>
          <li>Una cookie técnica por encuesta, que recuerda durante un año que ese dispositivo ya votó.</li>
          <li>Almacenamiento local para recordar el tema claro u oscuro y las encuestas que ya votaste.</li>
        </ul>
        <h3>Publicidad de Google</h3>
        <p>
          El sitio puede mostrar anuncios de Google AdSense. En ese caso, proveedores externos, incluido Google, usan cookies para
          mostrar anuncios según tus visitas a este y otros sitios. Podés desactivar la publicidad personalizada en la{" "}
          <a href="https://adssettings.google.com" rel="noopener noreferrer" target="_blank">configuración de anuncios de Google</a> y
          leer <a href="https://policies.google.com/technologies/partner-sites" rel="noopener noreferrer" target="_blank">cómo usa Google los datos</a>.
          No compartimos con anunciantes tu voto ni tu provincia.
        </p>
        <h3>Tus derechos</h3>
        <p>
          La Ley 25.326 de Protección de los Datos Personales te da derecho a acceder, rectificar y suprimir tus datos. La Agencia de
          Acceso a la Información Pública es el órgano de control y recibe reclamos por incumplimientos.
        </p>
      </Section>

      <Section id="terminos" title="Términos de uso">
        <ul>
          <li>El contenido es informativo y no constituye propaganda ni recomendación de voto.</li>
          <li>SuperEncuesta es un sitio independiente, sin vínculo con partidos, candidatos ni consultoras.</li>
          <li>Está prohibido automatizar votos o intentar alterar los resultados. Podemos anular votos con patrones irregulares.</li>
          <li>Podés compartir las placas mencionando a SuperEncuesta y sin modificar los datos.</li>
          <li>Los espacios patrocinados se identifican como publicidad.</li>
          <li>Los resultados pueden pausarse durante los períodos de veda que fije la ley electoral.</li>
        </ul>
        <p className="text-sm text-mute">
          Mapa: límites del Instituto Geográfico Nacional, a partir de argentina-map-react (licencia MIT).
        </p>
      </Section>

      <Section id="contacto" title="Contacto">
        {contactEmail ? (
          <p>Para consultas, correcciones o pedidos sobre tus datos, escribinos a <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.</p>
        ) : (
          <p>El correo de contacto se publicará en esta sección.</p>
        )}
      </Section>
    </div>
  );
}
