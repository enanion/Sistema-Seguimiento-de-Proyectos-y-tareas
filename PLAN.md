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
      └── Proyectos (cada uno con su equipo BIORG + cliente)
           ├── Objetivos (cada uno con el plazo que necesite)
           │    ├── Tareas → responsable + fecha + estado
           │    └── Entregables y archivos
           ├── Línea de tiempo: reuniones, visitas, entregas, talleres
           │    └── Acta, participantes, archivos, tareas que surgieron, comentarios
           ├── Issues (lo que bloquea el avance)
           │    └── Definición del problema → evidencia → 5 porqués → causa raíz → acciones
           └── Documentos (enlaces a Google Drive), clasificados por tipo:
                carpetas · material del cliente · trabajo en curso · actas · entregables · evidencia
```

**Documentos en Drive.** Los archivos se quedan en Google Drive; la plataforma guarda el enlace
y lo ordena por proyecto, objetivo, reunión, issue y tipo. Quién puede abrir cada archivo lo
decide Drive, por eso cada proyecto tiene accesos rápidos a su carpeta interna y a su carpeta
compartida con el cliente.

**Interno o compartido.** Tareas, reuniones, issues, archivos y comentarios pueden marcarse
como *Interno* (solo lo ve el equipo BIORG) o *Compartido con el cliente*. Reemplaza los
grupos y carpetas duplicados (uno interno y otro con el cliente).

**Conversaciones.** El chat del día a día sigue en Google Chat o WhatsApp. En la plataforma
quedan los comentarios sobre cada tarea, issue o reunión, para que las decisiones queden
guardadas junto a lo que corresponden.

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
- [x] Pantallas con datos de ejemplo: inicio, mis tareas, proyectos, issues, clientes.
- [x] **Equipo por proyecto** (BIORG + cliente).
- [x] **Objetivos** con fecha de inicio y límite → **tareas** con responsable, fecha y estado.
- [x] **Línea de tiempo** del proyecto: reuniones, visitas, entregas, con acta, archivos y tareas.
- [x] **Issues** con definición del problema (esperado vs. real, dónde, cuándo, cuánto, cómo se
      detectó), evidencia, 5 porqués, causa raíz y acciones. Avisos si falta evidencia o datos.
- [x] **Documentos como enlaces a Google Drive**, clasificados por tipo y estado, con accesos rápidos a las carpetas del proyecto.
- [x] **Calendario** mensual de reuniones y vencimientos, con filtro por proyecto y "solo lo mío" (lista en el celular).
- [x] **Interno / compartido** en tareas, reuniones, issues, archivos y comentarios.
- [x] **Comentarios** en issues y reuniones.
- [x] Vista **"Mis tareas"** con tabla tipo Excel y exportación a CSV.
- [x] Reglas de permisos por rol en la app (demo con selector de usuario).
- [x] Esquema de base de datos con permisos por rol (RLS), probado en PostgreSQL.
- [x] Conexión con Supabase: datos guardados, inicio de sesión y permisos en la base.
- [x] Invitaciones con enlace de acceso para compartir por WhatsApp o email (sin depender del envío de emails).
- [x] Alta de **clientes** y **personas**, y alta y edición de **proyectos** con su **equipo**.
- [x] Página **Equipo BIORG** para el administrador.
- [x] **Editar y eliminar** personas, clientes, proyectos, objetivos, tareas, reuniones, documentos, issues y comentarios (con confirmación).
- [x] Publicación en Vercel.
- [x] **Ficha de cada persona** (`/personas/<id>`): presentación, contacto (LinkedIn, WhatsApp, agenda para
      reservar reuniones), datos para facturar y documentos, cada dato visible para todos o solo para BIORG.
      Solo la edita su dueño. Muestra sus proyectos (con su rol en cada uno), su carga de trabajo, su
      actividad reciente y sus ausencias. El equipo BIORG puede dejar **notas internas** sobre cada persona.
- [x] Página **Equipo BIORG** abierta a todos los consultores, con proyectos activos, tareas abiertas y vencidas de cada uno.
- [x] **Ausencias** (vacaciones, licencias) en la ficha, en los equipos de proyecto y en el calendario.
- [x] **Rol en el proyecto** de cada integrante del equipo (opcional) y botón **Reservar reunión** donde aparece la persona.
- [x] **Buscar horario**: cada persona conecta sus calendarios (solo disponible/ocupado, varios por persona) y su
      horario de reuniones; la app muestra los huecos en que todos están libres (o falta uno) y arma la invitación
      de Google Calendar. También como herramienta de Claude (`buscar_horario`).

### Etapa 2 — Más herramientas EOS

- **Reunión semanal (Level 10):** agenda, scorecard, repaso de objetivos y lista de issues.
- **Scorecard:** indicadores semanales con meta y responsable.
- **Visión (V/TO)** y **organigrama de responsabilidades** de cada cliente.
- **Procesos:** mapa de procesos y ficha de cada uno, con responsable e indicadores.

### Etapa 3 — Extras

- Avisos por email: tarea asignada, tarea por vencer, tarea vencida.
- Reportes para presentar al cliente.
- IA: leer un documento del proyecto (PDF, Word, HTML) y proponer objetivos y tareas
  para revisar antes de cargarlos.

## Alternativas evaluadas (noviembre 2026)

| Herramienta | Por qué no |
|---|---|
| Ninety (EOS) | El plan gratis no permite crear objetivos, tareas ni issues; el pago es por usuario. |
| Basecamp | Buena separación interna/cliente, pero gratis tiene un solo proyecto y no tiene EOS. |
| Zoho Projects | Gratis limitado a pocos usuarios y proyectos; sin EOS ni análisis de causas. |

Ninguna combina sin costo: separación interno/cliente, flujo de issues con análisis de causas y
línea de tiempo del proyecto. Se toman como referencia el "visible para el cliente" de Basecamp
y el flujo de issues de EOS.

## Forma de trabajo

- Cada etapa se sube a GitHub y se prueba antes de pasar a la siguiente.
- Antes de cada etapa se repasa este plan y se ajusta si hace falta.

## Lo que se necesita del equipo de BIORG

- [ ] Crear una cuenta gratuita en **Supabase** (supabase.com).
- [ ] Crear una cuenta gratuita en **Vercel** (vercel.com), conectada a GitHub.
- [ ] Confirmar los nombres de los 3 clientes y de las personas que van a usar la app.
- [ ] Elegir el nombre de la aplicación (provisorio: *Sistema de Seguimiento de Proyectos y Tareas*).
