insert into public.districts (id, name, slug) values
  ('NAC','Total Nacional','total-nacional'),
  ('CABA','Ciudad Autónoma de Buenos Aires','caba'),
  ('PBA','Buenos Aires','buenos-aires'),
  ('CAT','Catamarca','catamarca'),
  ('CHA','Chaco','chaco'),
  ('CHU','Chubut','chubut'),
  ('CBA','Córdoba','cordoba'),
  ('COR','Corrientes','corrientes'),
  ('ER','Entre Ríos','entre-rios'),
  ('FOR','Formosa','formosa'),
  ('JUJ','Jujuy','jujuy'),
  ('LP','La Pampa','la-pampa'),
  ('LR','La Rioja','la-rioja'),
  ('MZA','Mendoza','mendoza'),
  ('MIS','Misiones','misiones'),
  ('NQN','Neuquén','neuquen'),
  ('RN','Río Negro','rio-negro'),
  ('SAL','Salta','salta'),
  ('SJ','San Juan','san-juan'),
  ('SL','San Luis','san-luis'),
  ('SC','Santa Cruz','santa-cruz'),
  ('SFE','Santa Fe','santa-fe'),
  ('SDE','Santiago del Estero','santiago-del-estero'),
  ('TDF','Tierra del Fuego, Antártida e Islas del Atlántico Sur','tierra-del-fuego'),
  ('TUC','Tucumán','tucuman'),
  ('EXT','Exterior / Fuera de Argentina','exterior');

insert into public.candidates (name, party_coalition, color_hex, display_order) values
  ('Javier Milei','La Libertad Avanza','#7C3AED',1),
  ('Axel Kicillof','Peronismo','#0284C7',2),
  ('Myriam Bregman','Frente de Izquierda','#DC2626',3),
  ('Otros',null,'#64748B',4),
  ('NS/NC',null,'#475569',5);

-- Encuestas de EJEMPLO con valores ficticios: borrarlas al cargar datos reales.
with sample(district_id, casos, margen, m, k, b, o, n) as (values
  ('NAC', 1000, '±3,1%', 35, 33, 6, 14, 12),
  ('PBA',  800, '±3,5%', 32, 38, 7, 11, 12),
  ('CBA',  600, '±4,0%', 42, 21, 5, 19, 13)
), ins as (
  insert into public.polls (district_id, title, pollster, publish_date, sample_size, margin_of_error, methodology, status)
  select district_id, 'Datos de muestra (ficticios)', 'Consultora Ejemplo', date '2026-12-27', casos, margen,
    'Encuesta ficticia cargada para probar la plataforma. No representa una medición real.', 'published'
  from sample returning id, district_id
)
insert into public.poll_results (poll_id, candidate_id, percentage)
select ins.id, c.id, case c.name when 'Javier Milei' then s.m when 'Axel Kicillof' then s.k
  when 'Myriam Bregman' then s.b when 'Otros' then s.o else s.n end
from ins join sample s using (district_id) cross join public.candidates c;

with p as (
  insert into public.community_polls (slug, question, description, is_featured)
  values ('presidenciales-2027-comunidad', '¿A quién votarías hoy para Presidente 2027?',
    'Consulta abierta a la audiencia: un voto por dispositivo. No es una muestra representativa.', true)
  returning id
)
insert into public.community_options (community_poll_id, label, color_hex, display_order)
select p.id, o.label, o.color, o.ord from p cross join (values
  ('Javier Milei','#7C3AED',1), ('Axel Kicillof','#0284C7',2), ('Myriam Bregman','#DC2626',3),
  ('Otro candidato','#64748B',4), ('No sé / En blanco','#475569',5)) o(label, color, ord);

insert into public.site_settings (key, value) values
  ('banners', '[]'),
  ('donations', '{"cafecito":"","mercadopago":"","ceneka":""}'),
  ('contact', '{"email":""}');
