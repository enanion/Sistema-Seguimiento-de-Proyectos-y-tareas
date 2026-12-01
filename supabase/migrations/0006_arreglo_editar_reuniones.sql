-- =====================================================================
-- Arreglo (diciembre 2026): editar reuniones, visitas y entregas fallaba siempre.
-- El control de la migración 0004 que impide cambiar "subido por" en los documentos
-- también se ejecutaba en la tabla de eventos, que no tiene esa columna, y la base
-- rechazaba el cambio. Ahora ese chequeo solo se evalúa en la tabla de documentos.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

create or replace function privado.controlar_edicion_simple() returns trigger
language plpgsql security definer set search_path = public, privado as $$
begin
  if new.proyecto_id is distinct from old.proyecto_id then
    raise exception 'No se puede pasar a otro proyecto';
  end if;
  -- Separado en dos "if": así la columna subido_por solo se lee en la tabla de documentos.
  if tg_table_name = 'archivos' then
    if new.subido_por is distinct from old.subido_por then
      raise exception 'No se puede cambiar quién agregó el documento';
    end if;
  end if;
  return new;
end $$;
