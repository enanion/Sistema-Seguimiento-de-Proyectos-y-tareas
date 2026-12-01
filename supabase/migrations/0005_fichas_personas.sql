-- =====================================================================
-- Ficha de cada persona (diciembre 2026).
--   1. persona_datos: lo que cada persona carga en su ficha (presentación, agenda para reservar
--      reuniones, LinkedIn, WhatsApp, datos para facturar, documentos…). Solo la edita su dueño.
--      Cada dato es "compartido" (lo ven todos los que pueden ver la ficha) o "interno" (solo BIORG
--      y la propia persona).
--   2. persona_notas: notas internas del equipo BIORG sobre una persona. Nunca las ve la gente
--      del cliente ni la persona de la que se habla.
--   3. persona_ausencias: vacaciones, licencias o viajes. Solo las carga su dueño.
--   4. proyecto_participantes.rol_en_proyecto: rol de cada uno en el proyecto (opcional).
--   5. La regla de "quién ve a quién" pasa a una función (privado.puede_ver_persona) con la misma
--      lógica que la política de la migración 0002, para usarla también en las tablas nuevas.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

set search_path = public, privado;

-- ---------- Quién ve a quién ----------

create or replace function privado.puede_ver_persona(pid uuid) returns boolean
language sql stable security definer set search_path = public, privado as $$
  select pid = auth.uid() or exists (
    select 1 from personas p, personas yo
    where p.id = pid and yo.id = auth.uid()
      and (
        yo.rol = 'admin'
        or (p.cliente_id is not null and p.cliente_id = yo.cliente_id)
        or (p.cliente_id is null and yo.rol in ('admin', 'consultor'))
        or (p.cliente_id is not null and exists (
              select 1 from proyectos x where x.cliente_id = p.cliente_id and puede_ver_proyecto(x.id)))
        or exists (
              select 1 from proyecto_participantes pp
              where pp.persona_id = p.id and puede_ver_proyecto(pp.proyecto_id))
      )
  )
$$;

-- Un dato de la ficha: lo ve su dueño; el resto, si ve a la persona y (si es interno) si es de BIORG.
create or replace function privado.puede_ver_dato_persona(pid uuid, v visibilidad) returns boolean
language sql stable security definer set search_path = public, privado as $$
  select pid = auth.uid() or (privado.puede_ver_persona(pid) and (v = 'compartido' or soy_biorg()))
$$;

drop policy if exists "ver personas" on personas;
create policy "ver personas" on personas for select using (privado.puede_ver_persona(id));

-- ---------- Datos de la ficha ----------

create table if not exists persona_datos (
  id           uuid primary key default gen_random_uuid(),
  persona_id   uuid not null default auth.uid() references personas (id) on delete cascade,
  tipo         text not null check (tipo in (
                 'presentacion', 'agenda', 'linkedin', 'whatsapp', 'telefono', 'web', 'facturacion', 'documento', 'otro')),
  etiqueta     text not null default '' check (length(etiqueta) <= 200),
  valor        text not null check (length(valor) between 1 and 4000),
  visibilidad  visibilidad not null default 'compartido',
  creado_en    timestamptz not null default now(),
  -- Los enlaces, solo https; los teléfonos, solo números, espacios, guiones, paréntesis y el + del país.
  constraint persona_datos_enlace_https check (tipo not in ('agenda', 'linkedin', 'web', 'documento') or valor ~* '^https://'),
  constraint persona_datos_telefono check (tipo not in ('whatsapp', 'telefono') or valor ~ '^\+?[0-9][0-9 ().-]{5,24}$')
);
create index if not exists persona_datos_persona on persona_datos (persona_id);
alter table persona_datos enable row level security;

drop policy if exists "ver datos de personas" on persona_datos;
create policy "ver datos de personas" on persona_datos for select
  using (privado.puede_ver_dato_persona(persona_id, visibilidad));
-- Solo el dueño agrega, cambia o borra (ni siquiera el administrador toca la ficha de otro).
drop policy if exists "cada uno su ficha" on persona_datos;
create policy "cada uno su ficha" on persona_datos for all
  using (persona_id = auth.uid()) with check (persona_id = auth.uid());

-- ---------- Notas internas de BIORG ----------

create table if not exists persona_notas (
  id          uuid primary key default gen_random_uuid(),
  persona_id  uuid not null references personas (id) on delete cascade,
  autor_id    uuid references personas (id) on delete set null default auth.uid(),
  texto       text not null check (length(texto) between 1 and 4000),
  creado_en   timestamptz not null default now()
);
create index if not exists persona_notas_persona on persona_notas (persona_id);
alter table persona_notas enable row level security;

drop policy if exists "ver notas de personas" on persona_notas;
create policy "ver notas de personas" on persona_notas for select
  using (soy_biorg() and persona_id <> auth.uid() and privado.puede_ver_persona(persona_id));
drop policy if exists "escribir notas de personas" on persona_notas;
create policy "escribir notas de personas" on persona_notas for insert
  with check (soy_biorg() and autor_id = auth.uid() and persona_id <> auth.uid() and privado.puede_ver_persona(persona_id));
drop policy if exists "borrar notas de personas" on persona_notas;
create policy "borrar notas de personas" on persona_notas for delete
  using (soy_biorg() and persona_id <> auth.uid() and (autor_id = auth.uid() or mi_rol() = 'admin'));

-- Las notas no se editan (se borran y se escriben de nuevo); el autor no se puede cambiar.

-- ---------- Ausencias ----------

create table if not exists persona_ausencias (
  id           uuid primary key default gen_random_uuid(),
  persona_id   uuid not null default auth.uid() references personas (id) on delete cascade,
  desde        date not null,
  hasta        date not null,
  motivo       text not null default '' check (length(motivo) <= 300),
  visibilidad  visibilidad not null default 'compartido',
  creado_en    timestamptz not null default now(),
  constraint ausencia_fechas check (hasta >= desde)
);
create index if not exists persona_ausencias_persona on persona_ausencias (persona_id, hasta);
alter table persona_ausencias enable row level security;

drop policy if exists "ver ausencias" on persona_ausencias;
create policy "ver ausencias" on persona_ausencias for select
  using (privado.puede_ver_dato_persona(persona_id, visibilidad));
drop policy if exists "cada uno sus ausencias" on persona_ausencias;
create policy "cada uno sus ausencias" on persona_ausencias for all
  using (persona_id = auth.uid()) with check (persona_id = auth.uid());

-- ---------- Rol de cada uno en el proyecto ----------

alter table proyecto_participantes add column if not exists rol_en_proyecto text
  check (rol_en_proyecto is null or length(rol_en_proyecto) <= 80);

-- ---------- Permisos de la API ----------
-- Supabase da acceso a las tablas nuevas a los usuarios con sesión; lo que cada uno ve lo deciden las políticas.

grant select, insert, update, delete on persona_datos, persona_notas, persona_ausencias to authenticated;
revoke all on persona_datos, persona_notas, persona_ausencias from anon;
