-- =====================================================================
-- Esquema inicial: clientes, personas, proyectos con su equipo, objetivos,
-- tareas, línea de tiempo, issues (con definición del problema y 5 porqués),
-- archivos y comentarios, con permisos por rol (Row Level Security).
--
-- Reglas (las mismas que usa la demo en src/lib/datos.ts):
--   admin       → ve y edita todo.
--   consultor   → ve y edita los proyectos de cuyo equipo forma parte.
--   directivo   → ve y edita todos los proyectos de su organización.
--   integrante  → ve los proyectos de cuyo equipo forma parte y
--                 solo actualiza el estado de sus propias tareas.
--   La gente del cliente (directivo, integrante) nunca ve lo marcado como "interno".
-- =====================================================================

-- ---------- Tipos ----------

create type rol as enum ('admin', 'consultor', 'directivo', 'integrante');
create type visibilidad as enum ('interno', 'compartido');
create type estado_proyecto as enum ('planificado', 'en_curso', 'pausado', 'finalizado');
create type estado_tarea as enum ('pendiente', 'en_curso', 'hecha');
create type tipo_evento as enum ('reunion', 'visita', 'entrega', 'taller', 'otro');
create type estado_issue as enum ('abierto', 'en_analisis', 'resuelto');
create type origen_problema as enum ('medicion', 'observacion', 'reclamo', 'comentario');
create type categoria_archivo as enum ('cliente', 'trabajo', 'acta', 'entregable', 'evidencia');
create type estado_archivo as enum ('borrador', 'final');
create type tipo_entidad as enum ('tarea', 'issue', 'evento');

-- ---------- Organización ----------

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

-- Equipo de cada proyecto: gente de BIORG y del cliente.
create table proyecto_participantes (
  proyecto_id  uuid not null references proyectos (id) on delete cascade,
  persona_id   uuid not null references personas (id) on delete cascade,
  primary key (proyecto_id, persona_id)
);

-- ---------- Trabajo ----------

create table objetivos (
  id              uuid primary key default gen_random_uuid(),
  proyecto_id     uuid not null references proyectos (id) on delete cascade,
  titulo          text not null,
  descripcion     text not null default '',
  responsable_id  uuid references personas (id) on delete set null,
  fecha_inicio    date,
  fecha_limite    date,
  creado_en       timestamptz not null default now(),
  constraint objetivo_fechas check (fecha_limite is null or fecha_inicio is null or fecha_limite >= fecha_inicio)
);

-- Línea de tiempo: reuniones, visitas, entregas, talleres.
create table eventos (
  id           uuid primary key default gen_random_uuid(),
  proyecto_id  uuid not null references proyectos (id) on delete cascade,
  tipo         tipo_evento not null default 'reunion',
  titulo       text not null,
  fecha        date not null,
  resumen      text not null default '',
  visibilidad  visibilidad not null default 'compartido',
  creado_en    timestamptz not null default now()
);

create table evento_participantes (
  evento_id   uuid not null references eventos (id) on delete cascade,
  persona_id  uuid not null references personas (id) on delete cascade,
  primary key (evento_id, persona_id)
);

create table tareas (
  id                 uuid primary key default gen_random_uuid(),
  proyecto_id        uuid not null references proyectos (id) on delete cascade,
  titulo             text not null,
  responsable_id     uuid references personas (id) on delete set null,
  fecha_limite       date,
  estado             estado_tarea not null default 'pendiente',
  visibilidad        visibilidad not null default 'compartido',
  -- De dónde salió (opcional): un objetivo, un issue o un evento.
  objetivo_id        uuid references objetivos (id) on delete cascade,
  issue_id           uuid,   -- FK más abajo (issues se crea después)
  evento_id          uuid references eventos (id) on delete set null,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now()
);

-- Issues: algo que bloquea el avance. Definición del problema → evidencia → 5 porqués → causa raíz → acciones.
create table issues (
  id                  uuid primary key default gen_random_uuid(),
  proyecto_id         uuid not null references proyectos (id) on delete cascade,
  titulo              text not null,
  estado              estado_issue not null default 'abierto',
  responsable_id      uuid references personas (id) on delete set null,
  fecha               date not null default current_date,
  visibilidad         visibilidad not null default 'compartido',
  objetivo_id         uuid references objetivos (id) on delete set null,
  tarea_bloqueada_id  uuid references tareas (id) on delete set null,
  -- Definición del problema
  def_esperado        text not null default '',
  def_real            text not null default '',
  def_donde           text not null default '',
  def_cuando          text not null default '',
  def_magnitud        text not null default '',
  def_origen          origen_problema,
  -- Análisis
  porques             text[] not null default '{}',
  causa_raiz          text not null default '',
  creado_por          uuid references personas (id) on delete set null default auth.uid(),
  creado_en           timestamptz not null default now(),
  constraint maximo_cinco_porques check (cardinality(porques) <= 5),
  constraint resuelto_con_causa check (estado <> 'resuelto' or causa_raiz <> '')
);

alter table tareas add constraint tareas_issue_fk foreign key (issue_id) references issues (id) on delete cascade;

-- Archivos: el contenido vive en Supabase Storage (bucket "archivos"); acá se guardan los datos y la clasificación.
create table archivos (
  id            uuid primary key default gen_random_uuid(),
  proyecto_id   uuid not null references proyectos (id) on delete cascade,
  nombre        text not null,
  ruta_storage  text not null unique,
  tipo_mime     text,
  tamano_bytes  bigint,
  categoria     categoria_archivo not null default 'trabajo',
  visibilidad   visibilidad not null default 'interno',
  estado        estado_archivo not null default 'final',
  objetivo_id   uuid references objetivos (id) on delete set null,
  evento_id     uuid references eventos (id) on delete set null,
  issue_id      uuid references issues (id) on delete set null,
  subido_por    uuid references personas (id) on delete set null default auth.uid(),
  creado_en     timestamptz not null default now()
);

create table comentarios (
  id           uuid primary key default gen_random_uuid(),
  entidad      tipo_entidad not null,
  entidad_id   uuid not null,
  proyecto_id  uuid not null references proyectos (id) on delete cascade,
  autor_id     uuid references personas (id) on delete set null default auth.uid(),
  texto        text not null check (length(texto) between 1 and 4000),
  visibilidad  visibilidad not null default 'compartido',
  creado_en    timestamptz not null default now()
);

create index on personas (cliente_id);
create index on proyectos (cliente_id);
create index on proyecto_participantes (persona_id);
create index on objetivos (proyecto_id);
create index on tareas (proyecto_id);
create index on tareas (responsable_id);
create index on tareas (objetivo_id);
create index on tareas (issue_id);
create index on eventos (proyecto_id, fecha);
create index on issues (proyecto_id);
create index on archivos (proyecto_id);
create index on comentarios (entidad, entidad_id);

-- ---------- Funciones de permisos ----------
-- "security definer" para que puedan leer las tablas sin quedar atrapadas en sus propias políticas.

create function mi_rol() returns rol
language sql stable security definer set search_path = public as $$
  select rol from personas where id = auth.uid()
$$;

create function mi_cliente() returns uuid
language sql stable security definer set search_path = public as $$
  select cliente_id from personas where id = auth.uid()
$$;

create function cliente_de_proyecto(pr uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select cliente_id from proyectos where id = pr
$$;

create function soy_biorg() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(mi_rol() in ('admin', 'consultor'), false)
$$;

create function puede_ver_proyecto(pr uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from personas p join proyectos x on x.id = pr
    where p.id = auth.uid()
      and (
        p.rol = 'admin'
        or (p.rol = 'directivo' and p.cliente_id = x.cliente_id)
        or (p.rol in ('consultor', 'integrante') and exists (
              select 1 from proyecto_participantes pp where pp.proyecto_id = pr and pp.persona_id = p.id))
      )
  )
$$;

create function puede_editar_proyecto(pr uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select puede_ver_proyecto(pr) and mi_rol() <> 'integrante'
$$;

-- Ver un elemento: ver su proyecto y, si es interno, ser de BIORG.
create function puede_ver(pr uuid, v visibilidad) returns boolean
language sql stable security definer set search_path = public as $$
  select puede_ver_proyecto(pr) and (v = 'compartido' or soy_biorg())
$$;

-- La gente del cliente solo puede crear contenido compartido.
create function visibilidad_permitida(v visibilidad) returns boolean
language sql stable security definer set search_path = public as $$
  select v = 'compartido' or soy_biorg()
$$;

create function puede_editar_issue(i uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from issues x
    where x.id = i
      and puede_ver(x.proyecto_id, x.visibilidad)
      and (puede_editar_proyecto(x.proyecto_id) or x.responsable_id = auth.uid())
  )
$$;

-- Visibilidad del elemento comentado (para que un comentario nunca sea más visible que su elemento).
create function visibilidad_de(e tipo_entidad, id uuid) returns visibilidad
language sql stable security definer set search_path = public as $$
  select case e
    when 'tarea'  then (select visibilidad from tareas  where tareas.id  = $2)
    when 'issue'  then (select visibilidad from issues  where issues.id  = $2)
    when 'evento' then (select visibilidad from eventos where eventos.id = $2)
  end
$$;

create function proyecto_de(e tipo_entidad, id uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select case e
    when 'tarea'  then (select proyecto_id from tareas  where tareas.id  = $2)
    when 'issue'  then (select proyecto_id from issues  where issues.id  = $2)
    when 'evento' then (select proyecto_id from eventos where eventos.id = $2)
  end
$$;

-- ---------- Row Level Security ----------

alter table clientes               enable row level security;
alter table personas               enable row level security;
alter table proyectos              enable row level security;
alter table proyecto_participantes enable row level security;
alter table objetivos              enable row level security;
alter table eventos                enable row level security;
alter table evento_participantes   enable row level security;
alter table tareas                 enable row level security;
alter table issues                 enable row level security;
alter table archivos               enable row level security;
alter table comentarios            enable row level security;

-- Clientes: los de los proyectos que veo (y el propio, para la gente del cliente).
create policy "ver clientes" on clientes for select using (
  mi_rol() = 'admin'
  or id = mi_cliente()
  or exists (select 1 from proyectos x where x.cliente_id = clientes.id and puede_ver_proyecto(x.id))
);
create policy "admin gestiona clientes" on clientes for all using (mi_rol() = 'admin') with check (mi_rol() = 'admin');

-- Personas: yo, la gente de mi organización y quienes comparten proyecto conmigo.
create policy "ver personas" on personas for select using (
  id = auth.uid()
  or mi_rol() = 'admin'
  or (cliente_id is not null and cliente_id = mi_cliente())
  or exists (
    select 1 from proyecto_participantes pp
    where pp.persona_id = personas.id and puede_ver_proyecto(pp.proyecto_id)
  )
);
create policy "admin gestiona personas" on personas for all using (mi_rol() = 'admin') with check (mi_rol() = 'admin');

-- Proyectos: los crea el equipo BIORG o el directivo de su organización.
create policy "ver proyectos" on proyectos for select using (puede_ver_proyecto(id));
create policy "crear proyectos" on proyectos for insert with check (
  soy_biorg() or (mi_rol() = 'directivo' and cliente_id = mi_cliente())
);
create policy "editar proyectos" on proyectos for update using (puede_editar_proyecto(id))
  with check (mi_rol() = 'admin' or cliente_id = cliente_de_proyecto(id));
create policy "borrar proyectos" on proyectos for delete using (puede_editar_proyecto(id));

-- Equipo del proyecto
create policy "ver equipo" on proyecto_participantes for select using (puede_ver_proyecto(proyecto_id));
create policy "gestionar equipo" on proyecto_participantes for all
  using (puede_editar_proyecto(proyecto_id)) with check (puede_editar_proyecto(proyecto_id));

-- Objetivos
create policy "ver objetivos" on objetivos for select using (puede_ver_proyecto(proyecto_id));
create policy "gestionar objetivos" on objetivos for all
  using (puede_editar_proyecto(proyecto_id)) with check (puede_editar_proyecto(proyecto_id));

-- Línea de tiempo
create policy "ver eventos" on eventos for select using (puede_ver(proyecto_id, visibilidad));
create policy "gestionar eventos" on eventos for all
  using (puede_editar_proyecto(proyecto_id) and puede_ver(proyecto_id, visibilidad))
  with check (puede_editar_proyecto(proyecto_id) and visibilidad_permitida(visibilidad));
create policy "ver participantes de eventos" on evento_participantes for select
  using (exists (select 1 from eventos e where e.id = evento_id and puede_ver(e.proyecto_id, e.visibilidad)));
create policy "gestionar participantes de eventos" on evento_participantes for all
  using (exists (select 1 from eventos e where e.id = evento_id and puede_editar_proyecto(e.proyecto_id)))
  with check (exists (select 1 from eventos e where e.id = evento_id and puede_editar_proyecto(e.proyecto_id)));

-- Tareas
create policy "ver tareas" on tareas for select using (puede_ver(proyecto_id, visibilidad));
create policy "crear tareas" on tareas for insert with check (
  visibilidad_permitida(visibilidad)
  and (puede_editar_proyecto(proyecto_id) or (issue_id is not null and puede_editar_issue(issue_id)))
);
create policy "borrar tareas" on tareas for delete using (puede_editar_proyecto(proyecto_id));
create policy "editar tareas" on tareas for update
  using (puede_ver(proyecto_id, visibilidad) and (puede_editar_proyecto(proyecto_id) or responsable_id = auth.uid()))
  with check (puede_ver_proyecto(proyecto_id) and visibilidad_permitida(visibilidad));

-- Quien no edita el proyecto solo puede cambiar el estado de su tarea.
create function controlar_edicion_tarea() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.actualizado_en := now();
  if not puede_editar_proyecto(old.proyecto_id) then
    if (new.titulo, new.responsable_id, new.fecha_limite, new.visibilidad, new.proyecto_id, new.objetivo_id, new.issue_id, new.evento_id)
       is distinct from
       (old.titulo, old.responsable_id, old.fecha_limite, old.visibilidad, old.proyecto_id, old.objetivo_id, old.issue_id, old.evento_id) then
      raise exception 'Solo podés cambiar el estado de tus tareas';
    end if;
  end if;
  return new;
end $$;

create trigger tareas_control_edicion before update on tareas
  for each row execute function controlar_edicion_tarea();

-- Issues: cualquiera del proyecto puede reportar uno; lo trabajan su responsable y quien edita el proyecto.
create policy "ver issues" on issues for select using (puede_ver(proyecto_id, visibilidad));
create policy "reportar issues" on issues for insert with check (puede_ver_proyecto(proyecto_id) and visibilidad_permitida(visibilidad));
create policy "trabajar issues" on issues for update
  using (puede_editar_issue(id))
  with check (puede_ver_proyecto(proyecto_id) and visibilidad_permitida(visibilidad));
create policy "borrar issues" on issues for delete using (puede_editar_proyecto(proyecto_id));

-- Archivos: cualquiera del proyecto puede subir (la gente del cliente, solo compartidos).
create policy "ver archivos" on archivos for select using (puede_ver(proyecto_id, visibilidad));
create policy "subir archivos" on archivos for insert with check (puede_ver_proyecto(proyecto_id) and visibilidad_permitida(visibilidad));
create policy "editar archivos" on archivos for update
  using (puede_ver(proyecto_id, visibilidad) and (puede_editar_proyecto(proyecto_id) or subido_por = auth.uid()))
  with check (puede_ver_proyecto(proyecto_id) and visibilidad_permitida(visibilidad));
create policy "borrar archivos" on archivos for delete
  using (puede_ver(proyecto_id, visibilidad) and (puede_editar_proyecto(proyecto_id) or subido_por = auth.uid()));

-- Comentarios: un comentario nunca es más visible que el elemento comentado.
create policy "ver comentarios" on comentarios for select
  using (puede_ver(proyecto_id, visibilidad) and puede_ver(proyecto_id, visibilidad_de(entidad, entidad_id)));
create policy "comentar" on comentarios for insert with check (
  autor_id = auth.uid()
  and proyecto_id = proyecto_de(entidad, entidad_id)
  and puede_ver(proyecto_id, visibilidad_de(entidad, entidad_id))
  and visibilidad_permitida(visibilidad)
  and (visibilidad = 'interno' or visibilidad_de(entidad, entidad_id) = 'compartido')
);
create policy "borrar mis comentarios" on comentarios for delete using (autor_id = auth.uid());

-- ---------- Almacenamiento de archivos ----------
-- Bucket privado. Ruta: <proyecto_id>/<id del archivo>-<nombre>.
-- Se descarga con un enlace firmado que genera el servidor después de comprobar la tabla "archivos".

insert into storage.buckets (id, name, public) values ('archivos', 'archivos', false)
  on conflict (id) do nothing;

create policy "ver archivos visibles" on storage.objects for select using (
  bucket_id = 'archivos'
  and exists (select 1 from archivos a where a.ruta_storage = storage.objects.name and puede_ver(a.proyecto_id, a.visibilidad))
);
create policy "subir archivos a mis proyectos" on storage.objects for insert with check (
  bucket_id = 'archivos' and puede_ver_proyecto(((storage.foldername(name))[1])::uuid)
);
create policy "borrar archivos que puedo borrar" on storage.objects for delete using (
  bucket_id = 'archivos'
  and exists (
    select 1 from archivos a
    where a.ruta_storage = storage.objects.name
      and puede_ver(a.proyecto_id, a.visibilidad)
      and (puede_editar_proyecto(a.proyecto_id) or a.subido_por = auth.uid())
  )
);
