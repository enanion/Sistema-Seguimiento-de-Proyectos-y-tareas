# Plan del proyecto

Plataforma web para gestionar el trabajo de consultoría de BIORG con sus clientes,
basada en la metodología **EOS** (Entrepreneurial Operating System) y en la gestión
de procesos y mejora continua.

## Objetivo

Tener un único lugar donde:

- se carga la documentación de cada proyecto de consultoría;
- se definen objetivos, y de cada objetivo las tareas con responsable y fecha;
- se suben los entregables asociados a cada objetivo;
- se documentan los procesos de cada cliente con sus responsables;
- cada persona entra con su usuario y ve solo lo que le corresponde.

## Alcance inicial

- **3 clientes**, unas **5 personas por cliente**.
- Idioma: español.
- Sin herramientas EOS previas: la plataforma reemplaza planillas y documentos sueltos.

## Cómo se organiza la información

```
BIORG (consultora)
 └── Cliente (organización)
      ├── Personas y roles
      ├── Procesos (con responsable)
      └── Proyectos
           ├── Documentos del proyecto (PDF, Word, Excel, HTML)
           └── Objetivos
                ├── Entregables (archivos)
                └── Tareas → responsable + fecha + estado
```

## Roles y permisos

| Rol | Qué ve | Qué puede hacer |
|---|---|---|
| **Administrador** (BIORG) | Todos los clientes | Todo, incluida la gestión de usuarios |
| **Consultor** (BIORG) | Los clientes que tiene asignados | Crear y editar proyectos, objetivos, tareas y procesos |
| **Directivo del cliente** | Toda la información de su empresa | Crear y editar dentro de su empresa |
| **Integrante del cliente** | Sus tareas, sus procesos y los proyectos en los que participa | Actualizar sus tareas y subir entregables |

La información de cada cliente queda **aislada**: un cliente nunca ve datos de otro.
Esto se controla en la base de datos (no solo en las pantallas), por seguridad.

## Tecnología

| Pieza | Herramienta | Para qué |
|---|---|---|
| Aplicación web | **Next.js** (React + TypeScript) | Pantallas y lógica |
| Componentes visuales | **shadcn/ui** | Botones, formularios, menús, ventanas y avisos |
| Tablas | **AG Grid** (versión Community, gratuita) | Tablas tipo Excel: filtros, orden, edición en la celda |
| Base de datos, usuarios y archivos | **Supabase** | Inicio de sesión, permisos por persona, almacenamiento de documentos |
| Publicación | **Vercel** | Poner la app en internet |

Supabase y Vercel tienen plan gratuito, suficiente para el alcance inicial.

> **Nota sobre AG Grid:** la versión gratuita exporta a **CSV** (se abre en Excel).
> La exportación directa a archivo `.xlsx` es de la versión paga (Enterprise).
> Arrancamos con CSV; si hace falta `.xlsx`, se puede generar con otra librería gratuita.

## Identidad visual (tomada de biorganization.com)

| Uso | Color |
|---|---|
| Principal (verde azulado del logo) | `#009687` / web `#12A594` |
| Principal oscuro (hover, énfasis) | `#067A6F` |
| Principal claro (fondos suaves, iconos) | `#89D2CA` |
| Azul marino (logo, títulos) | `#00244D` |
| Texto | `#333333` |
| Fondo secundario | `#F0F5FA` |
| Gris (bordes, texto secundario) | `#ADB6BE` |

- Tipografía: **Inter**.
- Logo: BIORG (versión color, fondo transparente).
- Estilo: limpio, fondos claros, mucho espacio en blanco, acentos en verde azulado.

## Etapas

### Etapa 1 — La base (primera versión usable)

- [x] Proyecto inicial: Next.js + shadcn/ui + AG Grid + identidad visual BIORG.
- [x] Pantallas con datos de ejemplo: inicio, mis tareas, proyectos, clientes.
- [x] **Objetivos** por proyecto → **tareas** con responsable, fecha y estado (crear y tildar).
- [x] Vista **"Mis tareas"** con tabla tipo Excel y exportación a CSV.
- [x] Tablero de **avance por proyecto**.
- [x] Reglas de permisos por rol en la app (demo con selector de usuario).
- [x] Esquema de base de datos con permisos por rol (RLS), probado en PostgreSQL.
- [ ] Conexión con Supabase: base de datos, inicio de sesión y almacenamiento.
- [ ] Usuarios reales e invitaciones por email.
- [ ] Alta y edición de **clientes** y **proyectos** desde la app.
- [ ] Carga real de **documentos** y **entregables**.
- [ ] Publicación en Vercel.

### Etapa 2 — Herramientas EOS (incluye procesos y mejora)

- **Visión (V/TO):** visión, valores, foco y metas de cada cliente.
- **Organigrama de responsabilidades** (Accountability Chart): puestos, responsables y funciones.
- **Procesos:** mapa de procesos y ficha de cada uno (responsable, pasos, entradas, salidas,
  indicadores), con tareas vinculadas. Corresponde al componente *Process* de EOS.
- **Rocks:** objetivos trimestrales con responsable.
- **Scorecard:** indicadores semanales con meta y responsable.
- **Lista de temas** (Issues) para resolver con el método IDS. Acá también entran los
  proyectos de mejora y los problemas detectados en los procesos.
- **Reuniones semanales** (Level 10): agenda, temas tratados y tareas que salen de la reunión.

> Se descartó una etapa separada de Calidad: esos conceptos (procesos, mejora,
> indicadores, problemas) quedan cubiertos por las herramientas EOS.

### Etapa 3 — Extras

- Avisos por email: tarea asignada, tarea por vencer, tarea vencida.
- Reportes para presentar al cliente.
- IA: leer un documento del proyecto (PDF, Word, HTML) y proponer objetivos y tareas
  para revisar antes de cargarlos.

## Forma de trabajo

- Cada etapa se sube a GitHub y se prueba antes de pasar a la siguiente.
- Antes de cada etapa se repasa este plan y se ajusta si hace falta.

## Lo que se necesita del equipo de BIORG

- [ ] Crear una cuenta gratuita en **Supabase** (supabase.com).
- [ ] Crear una cuenta gratuita en **Vercel** (vercel.com), conectada a GitHub.
- [ ] Confirmar los nombres de los 3 clientes y de las personas que van a usar la app.
- [ ] Elegir el nombre de la aplicación (provisorio: *Sistema de Seguimiento de Proyectos y Tareas*).
