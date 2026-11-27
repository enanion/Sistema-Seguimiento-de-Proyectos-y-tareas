-- =====================================================================
-- Avatar de cada persona: un emoji y un color de fondo (opcionales).
-- Cada persona elige el suyo desde "Mi perfil".
-- =====================================================================

alter table personas add column if not exists emoji text check (emoji is null or length(emoji) <= 16);
alter table personas add column if not exists color text check (
  color is null or color in ('verde', 'azul', 'celeste', 'violeta', 'rosa', 'naranja', 'amarillo', 'gris')
);
