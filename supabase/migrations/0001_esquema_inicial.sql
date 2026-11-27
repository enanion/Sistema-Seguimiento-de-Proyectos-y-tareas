-- =====================================================================
-- Esquema inicial: clientes, personas, proyectos, objetivos, tareas,
-- documentos y entregables, con permisos por rol (Row Level Security).
--
-- Reglas de visibilidad (las mismas que usa la demo en src/lib/datos.ts):
--   admin       → ve y edita todo.
--   consultor   → ve y edita los clientes que tiene asignados.
--   directivo   → ve y edita todo lo de su organización.
--   integrante  → ve los proyectos en los que participa y
--                 solo actualiza el estado de sus propias tareas.
-- =====================================================================

-- ---------- Tipos ----------

create type rol as enum ('admin', 'consultor', 'directivo', 'integrante');
create type estado_proyecto as enum ('planificado', 'en_curso', 'pausado', 'finalizado');
create type estado_tarea as enum ('pendiente', 'en_curso', 'hecha');

-- ---------- Tablas ----------

create table clientes (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null,
  rubro       text,
  creado_en   timestamptz not null default now()
);

-- Una fila por usuario de Supabase Auth.
create table personas (
  id          uuid primary key references auth.users (id) on delete cascade,
  nombre      text not null,
  email       text not null unique,
  rol         rol not null default 'integrante',
  cliente_id  uuid references clientes (id) on delete set null,
  puesto      text,
  creado_en   timestamptz not null default now(),
  -- El equipo BIORG (admin y consultor) no pertenece a un cliente; la gente del cliente sí.
  constraint persona_cliente_coherente check (
    (rol in ('admin', 'consultor') and cliente_id is null) or
    (rol in ('directivo', 'integrante') and cliente_id is not null)
  )
);

create table cliente_consultores (
  cliente_id    uuid not null references clientes (id) on delete cascade,
  consultor_id  uuid not null references personas (id) on delete cascade,
  primary key (cliente_id, consultor_id)
);

create table proyectos (
  id              uuid primary key default gen_random_uuid(),
  cliente_id      uuid not null references clientes (id) on delete cascade,
  nombre          text not null,
  descripcion     text not null default '',
  estado          estado_proyecto not null default 'planificado',
  fecha_inicio    date,
  fecha_fin       date,
  responsable_id  uuid references personas (id) on delete set null,
  creado_en       timestamptz not null default now()
);

create table proyecto_participantes (
  proyecto_id  uuid not null references proyectos (id) on delete cascade,
  persona_id   uuid not null references personas (id) on delete cascade,
  primary key (proyecto_id, persona_id)
);

create table objetivos (
  id              uuid primary key default gen_random_uuid(),
  proyecto_id     uuid not null references proyectos (id) on delete cascade,
  titulo          text not null,
  descripcion     text not null default '',
  responsable_id  uuid references personas (id) on delete set null,
  fecha_limite    date,
  orden           int not null default 0,
  creado_en       timestamptz not null default now()
);

create table tareas (
  id              uuid primary key default gen_random_uuid(),
  objetivo_id     uuid not null references objetivos (id) on delete cascade,
  titulo          text not null,
  responsable_id  uuid references personas (id) on delete set null,
  fecha_limite    date,
  estado          estado_tarea not null default 'pendiente',
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);

-- Archivos: el contenido vive en Supabase Storage (bucket "archivos");
-- estas tablas guardan los datos del archivo y a qué pertenece.
create table documentos (
  id            uuid primary key default gen_random_uuid(),
  proyecto_id   uuid not null references proyectos (id) on delete cascade,
  nombre        text not null,
  ruta_storage  text not null unique,
  tipo_mime     text,
  tamano_bytes  bigint,
  subido_por    uuid references personas (id) on delete set null default auth.uid(),
  creado_en     timestamptz not null default now()
);

create table entregables (
  id            uuid primary key default gen_random_uuid(),
  objetivo_id   uuid not null references objetivos (id) on delete cascade,
  nombre        text not null,
  ruta_storage  text not null unique,
  tipo_mime     text,
  tamano_bytes  bigint,
  subido_por    uuid references personas (id) on delete set null default auth.uid(),
  creado_en     timestamptz not null default now()
);

create index on personas (cliente_id);
create index on proyectos (cliente_id);
create index on objetivos (proyecto_id);
create index on tareas (objetivo_id);
create index on tareas (responsable_id);
create index on documentos (proyecto_id);
create index on entregables (objetivo_id);

-- ---------- Funciones de permisos ----------
-- "security definer" para que puedan leer las tablas sin quedar atrapadas en sus propias políticas.

create function mi_rol() returns rol
language sql stable security definer set search_path = public as $$
  select rol from personas where id = auth.uid()
$$;

create function puede_ver_cliente(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from personas p
    where p.id = auth.uid()
      and (
        p.rol = 'admin'
        or (p.rol = 'consultor' and exists (
              select 1 from cliente_consultores cc where cc.cliente_id = c and cc.consultor_id = p.id))
        or (p.rol in ('directivo', 'integrante') and p.cliente_id = c)
      )
  )
$$;

create function puede_ver_proyecto(pr uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from proyectos x
    where x.id = pr
      and puede_ver_cliente(x.cliente_id)
      and (
        mi_rol() <> 'integrante'
        or exists (select 1 from proyecto_participantes pp where pp.proyecto_id = pr and pp.persona_id = auth.uid())
      )
  )
$$;

create function puede_editar_proyecto(pr uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select puede_ver_proyecto(pr) and mi_rol() <> 'integrante'
$$;

create function proyecto_de_objetivo(o uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select proyecto_id from objetivos where id = o
$$;

-- ---------- Row Level Security ----------

alter table clientes               enable row level security;
alter table personas               enable row level security;
alter table cliente_consultores    enable row level security;
alter table proyectos              enable row level security;
alter table proyecto_participantes enable row level security;
alter table objetivos              enable row level security;
alter table tareas                 enable row level security;
alter table documentos             enable row level security;
alter table entregables            enable row level security;

-- Clientes
create policy "ver clientes" on clientes for select using (puede_ver_cliente(id));
create policy "admin gestiona clientes" on clientes for all using (mi_rol() = 'admin') with check (mi_rol() = 'admin');

-- Personas: cada uno se ve a sí mismo, al equipo BIORG asignado y a la gente de los clientes que puede ver.
create policy "ver personas" on personas for select using (
  id = auth.uid()
  or mi_rol() = 'admin'
  or (cliente_id is not null and puede_ver_cliente(cliente_id))
  or (cliente_id is null and exists (
        select 1 from cliente_consultores cc where cc.consultor_id = personas.id and puede_ver_cliente(cc.cliente_id)))
);
create policy "admin gestiona personas" on personas for all using (mi_rol() = 'admin') with check (mi_rol() = 'admin');

-- Consultores asignados
create policy "ver asignaciones" on cliente_consultores for select using (puede_ver_cliente(cliente_id));
create policy "admin asigna consultores" on cliente_consultores for all using (mi_rol() = 'admin') with check (mi_rol() = 'admin');

-- Proyectos
create policy "ver proyectos" on proyectos for select using (puede_ver_proyecto(id));
create policy "crear proyectos" on proyectos for insert with check (puede_ver_cliente(cliente_id) and mi_rol() <> 'integrante');
create policy "editar proyectos" on proyectos for update using (puede_editar_proyecto(id)) with check (puede_ver_cliente(cliente_id));
create policy "borrar proyectos" on proyectos for delete using (puede_editar_proyecto(id));

-- Participantes
create policy "ver participantes" on proyecto_participantes for select using (puede_ver_proyecto(proyecto_id));
create policy "gestionar participantes" on proyecto_participantes for all
  using (puede_editar_proyecto(proyecto_id)) with check (puede_editar_proyecto(proyecto_id));

-- Objetivos
create policy "ver objetivos" on objetivos for select using (puede_ver_proyecto(proyecto_id));
create policy "gestionar objetivos" on objetivos for all
  using (puede_editar_proyecto(proyecto_id)) with check (puede_editar_proyecto(proyecto_id));

-- Tareas
create policy "ver tareas" on tareas for select using (puede_ver_proyecto(proyecto_de_objetivo(objetivo_id)));
create policy "crear tareas" on tareas for insert with check (puede_editar_proyecto(proyecto_de_objetivo(objetivo_id)));
create policy "borrar tareas" on tareas for delete using (puede_editar_proyecto(proyecto_de_objetivo(objetivo_id)));
create policy "editar tareas" on tareas for update
  using (
    puede_editar_proyecto(proyecto_de_objetivo(objetivo_id))
    or (responsable_id = auth.uid() and puede_ver_proyecto(proyecto_de_objetivo(objetivo_id)))
  )
  with check (puede_ver_proyecto(proyecto_de_objetivo(objetivo_id)));

-- El integrante solo puede cambiar el estado de su tarea, no el resto de los campos.
create function controlar_edicion_tarea() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.actualizado_en := now();
  if not puede_editar_proyecto(proyecto_de_objetivo(old.objetivo_id)) then
    if new.titulo is distinct from old.titulo
       or new.responsable_id is distinct from old.responsable_id
       or new.fecha_limite is distinct from old.fecha_limite
       or new.objetivo_id is distinct from old.objetivo_id then
      raise exception 'Solo podés cambiar el estado de tus tareas';
    end if;
  end if;
  return new;
end $$;

create trigger tareas_control_edicion before update on tareas
  for each row execute function controlar_edicion_tarea();

-- Documentos del proyecto: los ve quien ve el proyecto; los sube quien lo edita.
create policy "ver documentos" on documentos for select using (puede_ver_proyecto(proyecto_id));
create policy "gestionar documentos" on documentos for all
  using (puede_editar_proyecto(proyecto_id)) with check (puede_editar_proyecto(proyecto_id));

-- Entregables: cualquiera que vea el proyecto puede subir; solo editores o quien lo subió pueden borrar.
create policy "ver entregables" on entregables for select using (puede_ver_proyecto(proyecto_de_objetivo(objetivo_id)));
create policy "subir entregables" on entregables for insert with check (puede_ver_proyecto(proyecto_de_objetivo(objetivo_id)));
create policy "borrar entregables" on entregables for delete using (
  puede_editar_proyecto(proyecto_de_objetivo(objetivo_id)) or subido_por = auth.uid()
);

-- ---------- Almacenamiento de archivos ----------
-- Bucket privado. Ruta de cada archivo: <proyecto_id>/<documentos|entregables>/<nombre>

insert into storage.buckets (id, name, public) values ('archivos', 'archivos', false)
  on conflict (id) do nothing;

create policy "ver archivos de mis proyectos" on storage.objects for select using (
  bucket_id = 'archivos' and puede_ver_proyecto(((storage.foldername(name))[1])::uuid)
);
create policy "subir archivos a mis proyectos" on storage.objects for insert with check (
  bucket_id = 'archivos' and puede_ver_proyecto(((storage.foldername(name))[1])::uuid)
);
create policy "borrar archivos de proyectos que edito" on storage.objects for delete using (
  bucket_id = 'archivos' and puede_editar_proyecto(((storage.foldername(name))[1])::uuid)
);
