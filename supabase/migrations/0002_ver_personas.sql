-- =====================================================================
-- Ajuste de quién ve a quién (tabla personas).
-- Antes: cada uno veía a quienes comparten proyecto con él y a la gente de su organización.
-- Ahora, además:
--   - el equipo BIORG ve a todo el equipo BIORG (para armar equipos de proyecto);
--   - quien ve algún proyecto de un cliente ve a todas las personas de ese cliente
--     (para poder sumar a alguien recién cargado al equipo de un proyecto).
-- =====================================================================

drop policy if exists "ver personas" on personas;

create policy "ver personas" on personas for select using (
  id = auth.uid()
  or mi_rol() = 'admin'
  or (cliente_id is not null and cliente_id = mi_cliente())
  or (cliente_id is null and soy_biorg())
  or (cliente_id is not null and exists (
        select 1 from proyectos x where x.cliente_id = personas.cliente_id and puede_ver_proyecto(x.id)))
  or exists (
    select 1 from proyecto_participantes pp
    where pp.persona_id = personas.id and puede_ver_proyecto(pp.proyecto_id)
  )
);
