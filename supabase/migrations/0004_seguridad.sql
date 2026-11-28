-- =====================================================================
-- Ajustes de seguridad (revisión de noviembre 2026).
-- La base pasa a ser tan estricta como la app:
--   1. Solo el administrador borra proyectos.
--   2. Un consultor crea proyectos solo en los clientes con los que ya trabaja.
--   3. Tareas, issues y documentos solo pueden apuntar a objetivos, issues, reuniones y tareas
--      de su mismo proyecto.
--   4. Responsables y equipos: solo gente del equipo del proyecto (y del mismo cliente o BIORG).
--   5. "Creado por" / "subido por" no se pueden falsear, y nada se puede mudar a otro proyecto.
--   6. Borrar tareas respeta lo interno; la gente del cliente no puede borrar en cadena tareas internas.
--   7. Las funciones auxiliares que revelan datos dejan de estar publicadas en la API.
--   8. Registro de acciones sensibles (auditoría) e intentos de inicio de sesión.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

-- ---------- Esquema privado (no se publica en la API de Supabase) ----------

create schema if not exists privado;
grant usage on schema privado to anon, authenticated;
-- Para que las políticas encuentren las funciones aunque esta migración se corra dos veces.
set search_path = public, privado;

-- Las políticas guardan la referencia a la función, así que siguen funcionando después de moverlas.
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname = 'cliente_de_proyecto') then
    alter function public.cliente_de_proyecto(uuid) set schema privado;
  end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname = 'proyecto_de') then
    alter function public.proyecto_de(tipo_entidad, uuid) set schema privado;
  end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname = 'visibilidad_de') then
    alter function public.visibilidad_de(tipo_entidad, uuid) set schema privado;
  end if;
end $$;

-- ---------- Funciones auxiliares nuevas ----------

-- ¿La persona está en el equipo del proyecto?
create or replace function privado.es_del_equipo(pr uuid, persona uuid) returns boolean
language sql stable security definer set search_path = public, privado as $$
  select exists (select 1 from proyecto_participantes where proyecto_id = pr and persona_id = persona)
$$;

-- ¿La persona puede integrar el equipo del proyecto? (de BIORG o del mismo cliente)
create or replace function privado.puede_integrar(pr uuid, persona uuid) returns boolean
language sql stable security definer set search_path = public, privado as $$
  select exists (
    select 1 from personas p join proyectos x on x.id = pr
    where p.id = persona and (p.cliente_id is null or p.cliente_id = x.cliente_id)
  )
$$;

-- ¿Todo lo que se referencia (si se referencia) es del mismo proyecto?
create or replace function privado.refs_en_proyecto(pr uuid, objetivo uuid, issue uuid, evento uuid, tarea uuid)
returns boolean
language sql stable security definer set search_path = public, privado as $$
  select (objetivo is null or exists (select 1 from objetivos where id = objetivo and proyecto_id = pr))
     and (issue    is null or exists (select 1 from issues    where id = issue    and proyecto_id = pr))
     and (evento   is null or exists (select 1 from eventos   where id = evento   and proyecto_id = pr))
     and (tarea    is null or exists (select 1 from tareas    where id = tarea    and proyecto_id = pr))
$$;

-- Nada se muda de proyecto, y un responsable nuevo tiene que ser del equipo.
-- (Solo se controla al cambiar el responsable, para no trabar ediciones si alguien salió del equipo.)
create or replace function privado.controlar_proyecto_y_responsable() returns trigger
language plpgsql security definer set search_path = public, privado as $$
begin
  if tg_op = 'UPDATE' and new.proyecto_id is distinct from old.proyecto_id then
    raise exception 'No se puede pasar a otro proyecto';
  end if;
  if new.responsable_id is not null
     and (tg_op = 'INSERT' or new.responsable_id is distinct from old.responsable_id)
     and not privado.es_del_equipo(new.proyecto_id, new.responsable_id)
     -- Quien reporta un issue puede quedar como responsable aunque no esté en el equipo (un directivo).
     and not (tg_table_name = 'issues' and new.responsable_id = auth.uid()) then
    raise exception 'El responsable tiene que ser del equipo del proyecto';
  end if;
  return new;
end $$;

drop trigger if exists objetivos_control on objetivos;
create trigger objetivos_control before insert or update on objetivos
  for each row execute function privado.controlar_proyecto_y_responsable();
drop trigger if exists tareas_control on tareas;
create trigger tareas_control before insert or update on tareas
  for each row execute function privado.controlar_proyecto_y_responsable();
drop trigger if exists issues_control on issues;
create trigger issues_control before insert or update on issues
  for each row execute function privado.controlar_proyecto_y_responsable();

-- Issues: "creado por" no cambia.
create or replace function privado.controlar_edicion_issue() returns trigger
language plpgsql security definer set search_path = public, privado as $$
begin
  if new.creado_por is distinct from old.creado_por then
    raise exception 'No se puede cambiar quién creó el issue';
  end if;
  return new;
end $$;
drop trigger if exists issues_control_edicion on issues;
create trigger issues_control_edicion before update on issues
  for each row execute function privado.controlar_edicion_issue();

-- Eventos y documentos: no se mudan de proyecto; "subido por" no cambia.
create or replace function privado.controlar_edicion_simple() returns trigger
language plpgsql security definer set search_path = public, privado as $$
begin
  if new.proyecto_id is distinct from old.proyecto_id then
    raise exception 'No se puede pasar a otro proyecto';
  end if;
  if tg_table_name = 'archivos' and new.subido_por is distinct from old.subido_por then
    raise exception 'No se puede cambiar quién agregó el documento';
  end if;
  return new;
end $$;
drop trigger if exists eventos_control_edicion on eventos;
create trigger eventos_control_edicion before update on eventos
  for each row execute function privado.controlar_edicion_simple();
drop trigger if exists archivos_control_edicion on archivos;
create trigger archivos_control_edicion before update on archivos
  for each row execute function privado.controlar_edicion_simple();

-- Al borrar un objetivo o un issue se borran sus tareas en cadena: la gente del cliente
-- no puede hacerlo si eso arrastra tareas internas de BIORG (que ni siquiera ve).
create or replace function privado.proteger_tareas_internas() returns trigger
language plpgsql security definer set search_path = public, privado as $$
begin
  if auth.uid() is not null and not soy_biorg() and exists (
    select 1 from tareas t
    where t.visibilidad = 'interno'
      and ((tg_table_name = 'objetivos' and t.objetivo_id = old.id)
        or (tg_table_name = 'issues'    and t.issue_id    = old.id))
  ) then
    raise exception 'Tiene tareas internas de BIORG asociadas: pedile al consultor que lo elimine';
  end if;
  return old;
end $$;
drop trigger if exists objetivos_proteger_internas on objetivos;
create trigger objetivos_proteger_internas before delete on objetivos
  for each row execute function privado.proteger_tareas_internas();
drop trigger if exists issues_proteger_internas on issues;
create trigger issues_proteger_internas before delete on issues
  for each row execute function privado.proteger_tareas_internas();

-- ---------- Proyectos ----------

drop policy if exists "borrar proyectos" on proyectos;
create policy "borrar proyectos" on proyectos for delete using (mi_rol() = 'admin');

drop policy if exists "crear proyectos" on proyectos;
create policy "crear proyectos" on proyectos for insert with check (
  mi_rol() = 'admin'
  or (mi_rol() = 'directivo' and cliente_id = mi_cliente())
  or (mi_rol() = 'consultor' and exists (
        select 1 from proyectos x where x.cliente_id = proyectos.cliente_id and puede_ver_proyecto(x.id)))
);

-- Equipo: solo gente de BIORG o del cliente del proyecto.
drop policy if exists "gestionar equipo" on proyecto_participantes;
create policy "gestionar equipo" on proyecto_participantes for all
  using (puede_editar_proyecto(proyecto_id))
  with check (puede_editar_proyecto(proyecto_id) and privado.puede_integrar(proyecto_id, persona_id));

-- Participantes de una reunión: solo gente del equipo.
drop policy if exists "gestionar participantes de eventos" on evento_participantes;
create policy "gestionar participantes de eventos" on evento_participantes for all
  using (exists (select 1 from eventos e where e.id = evento_id and puede_editar_proyecto(e.proyecto_id)))
  with check (exists (
    select 1 from eventos e
    where e.id = evento_id and puede_editar_proyecto(e.proyecto_id) and privado.es_del_equipo(e.proyecto_id, persona_id)
  ));

-- ---------- Tareas ----------

drop policy if exists "crear tareas" on tareas;
create policy "crear tareas" on tareas for insert with check (
  visibilidad_permitida(visibilidad)
  and privado.refs_en_proyecto(proyecto_id, objetivo_id, issue_id, evento_id, null)
  and (puede_editar_proyecto(proyecto_id) or (issue_id is not null and puede_editar_issue(issue_id)))
);

drop policy if exists "editar tareas" on tareas;
create policy "editar tareas" on tareas for update
  using (puede_ver(proyecto_id, visibilidad) and (puede_editar_proyecto(proyecto_id) or responsable_id = auth.uid()))
  with check (
    puede_ver_proyecto(proyecto_id) and visibilidad_permitida(visibilidad)
    and privado.refs_en_proyecto(proyecto_id, objetivo_id, issue_id, evento_id, null)
  );

drop policy if exists "borrar tareas" on tareas;
create policy "borrar tareas" on tareas for delete
  using (puede_editar_proyecto(proyecto_id) and puede_ver(proyecto_id, visibilidad));

-- ---------- Issues ----------

drop policy if exists "reportar issues" on issues;
create policy "reportar issues" on issues for insert with check (
  puede_ver_proyecto(proyecto_id) and visibilidad_permitida(visibilidad)
  and creado_por = auth.uid()
  and privado.refs_en_proyecto(proyecto_id, objetivo_id, null, null, tarea_bloqueada_id)
);

drop policy if exists "trabajar issues" on issues;
create policy "trabajar issues" on issues for update
  using (puede_editar_issue(id))
  with check (
    puede_ver_proyecto(proyecto_id) and visibilidad_permitida(visibilidad)
    and privado.refs_en_proyecto(proyecto_id, objetivo_id, null, null, tarea_bloqueada_id)
  );

drop policy if exists "borrar issues" on issues;
create policy "borrar issues" on issues for delete
  using (puede_editar_proyecto(proyecto_id) and puede_ver(proyecto_id, visibilidad));

-- ---------- Documentos ----------

drop policy if exists "agregar documentos" on archivos;
create policy "agregar documentos" on archivos for insert with check (
  puede_ver_proyecto(proyecto_id) and visibilidad_permitida(visibilidad)
  and subido_por = auth.uid()
  and (categoria <> 'carpeta' or puede_editar_proyecto(proyecto_id))
  and privado.refs_en_proyecto(proyecto_id, objetivo_id, issue_id, evento_id, null)
);

drop policy if exists "editar archivos" on archivos;
create policy "editar archivos" on archivos for update
  using (puede_ver(proyecto_id, visibilidad) and (puede_editar_proyecto(proyecto_id) or subido_por = auth.uid()))
  with check (
    puede_ver_proyecto(proyecto_id) and visibilidad_permitida(visibilidad)
    and (categoria <> 'carpeta' or puede_editar_proyecto(proyecto_id))
    and privado.refs_en_proyecto(proyecto_id, objetivo_id, issue_id, evento_id, null)
  );

-- Enlaces nuevos o editados: solo https (los que ya existen con http quedan como están).
alter table archivos drop constraint if exists archivos_url_https;
alter table archivos add constraint archivos_url_https check (url ~* '^https://') not valid;

-- ---------- Auditoría ----------
-- Quién hizo qué en acciones sensibles. La escribe el servidor (clave secreta); solo el admin la lee.

create table if not exists auditoria (
  id          bigint generated always as identity primary key,
  creado_en   timestamptz not null default now(),
  persona_id  uuid references personas (id) on delete set null,
  accion      text not null,
  detalle     jsonb not null default '{}'
);
create index if not exists auditoria_creado_en on auditoria (creado_en desc);
alter table auditoria enable row level security;
drop policy if exists "admin ve auditoria" on auditoria;
create policy "admin ve auditoria" on auditoria for select using (mi_rol() = 'admin');

-- ---------- Intentos de inicio de sesión ----------
-- Para frenar a quien prueba contraseñas. Solo la usa el servidor (clave secreta): sin políticas.

create table if not exists intentos_login (
  id         bigint generated always as identity primary key,
  creado_en  timestamptz not null default now(),
  email      text not null,
  ip         text not null
);
create index if not exists intentos_login_email on intentos_login (email, creado_en desc);
create index if not exists intentos_login_ip on intentos_login (ip, creado_en desc);
alter table intentos_login enable row level security;

-- ---------- El resto de las funciones de permisos, también fuera de la API ----------
-- Se usan solo desde las políticas y los disparadores (que las encuentran igual después de moverlas).
-- Como se llaman entre sí por nombre, buscan en "public" y en "privado".

do $$
declare f text;
begin
  foreach f in array array[
    'mi_rol()', 'mi_cliente()', 'soy_biorg()', 'puede_ver_proyecto(uuid)', 'puede_editar_proyecto(uuid)',
    'puede_ver(uuid, visibilidad)', 'visibilidad_permitida(visibilidad)', 'puede_editar_issue(uuid)',
    'controlar_edicion_tarea()'
  ] loop
    if to_regprocedure('public.' || f) is not null then
      execute format('alter function public.%s set schema privado', f);
    end if;
    execute format('alter function privado.%s set search_path = public, privado', f);
  end loop;
  foreach f in array array[
    'cliente_de_proyecto(uuid)', 'proyecto_de(tipo_entidad, uuid)', 'visibilidad_de(tipo_entidad, uuid)',
    'es_del_equipo(uuid, uuid)', 'puede_integrar(uuid, uuid)', 'refs_en_proyecto(uuid, uuid, uuid, uuid, uuid)',
    'controlar_proyecto_y_responsable()', 'controlar_edicion_issue()', 'controlar_edicion_simple()',
    'proteger_tareas_internas()'
  ] loop
    execute format('alter function privado.%s set search_path = public, privado', f);
  end loop;
end $$;
