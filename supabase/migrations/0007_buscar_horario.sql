-- =====================================================================
-- Buscar horario (diciembre 2026).
--   1. Dos datos nuevos en la ficha:
--      - "calendario": dirección iCal de un calendario que comparte solo disponible/ocupado.
--        Una persona puede tener varios (por ejemplo, uno por cliente).
--      - "horario": días y franja en que la persona toma reuniones (uno por persona).
--   2. Las direcciones de los calendarios solo las ve su dueño. Para calcular los huecos en común,
--      el servidor las lee con la clave secreta, después de verificar que quien busca puede ver
--      a esas personas, y nunca las muestra.
-- Se puede correr más de una vez sin romper nada.
-- =====================================================================

set search_path = public, privado;

alter table persona_datos drop constraint if exists persona_datos_tipo_check;
alter table persona_datos add constraint persona_datos_tipo_check check (tipo in (
  'presentacion', 'agenda', 'linkedin', 'whatsapp', 'telefono', 'web', 'facturacion', 'documento', 'otro',
  'calendario', 'horario'));

alter table persona_datos drop constraint if exists persona_datos_enlace_https;
alter table persona_datos add constraint persona_datos_enlace_https
  check (tipo not in ('agenda', 'linkedin', 'web', 'documento', 'calendario') or valor ~* '^https://');

-- El horario se guarda como {"dias":[1,2,3,4,5],"desde":"09:00","hasta":"18:00"}.
alter table persona_datos drop constraint if exists persona_datos_horario;
alter table persona_datos add constraint persona_datos_horario
  check (tipo <> 'horario' or valor ~ '^\{"dias":\[[0-6](,[0-6]){0,6}\],"desde":"[0-2][0-9]:[0-5][0-9]","hasta":"[0-2][0-9]:[0-5][0-9]"\}$');

-- Un solo horario por persona.
create unique index if not exists persona_datos_un_horario on persona_datos (persona_id) where tipo = 'horario';

-- Las direcciones de los calendarios no las ve nadie más que su dueño (ni el admin).
drop policy if exists "ver datos de personas" on persona_datos;
create policy "ver datos de personas" on persona_datos for select
  using ((tipo <> 'calendario' or persona_id = auth.uid()) and privado.puede_ver_dato_persona(persona_id, visibilidad));
