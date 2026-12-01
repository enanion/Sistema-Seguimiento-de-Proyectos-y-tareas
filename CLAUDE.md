# Guía para trabajar en este repositorio

Plataforma web de **BIORG** (consultora) para seguir proyectos con sus clientes: objetivos, tareas,
línea de tiempo de reuniones, issues con análisis de causas (EOS + calidad), documentos como enlaces
a Google Drive, calendario y permisos por rol. Ver `PLAN.md` (qué se hizo y qué falta) y `README.md`.

Leer también `AGENTS.md`: Next.js 16 tiene cambios grandes respecto de versiones anteriores
(`proxy.ts` en lugar de middleware, `params`/`searchParams` asincrónicos, Cache Components activado).
Ante dudas, consultar `node_modules/next/dist/docs/`.

## Quién lo usa

- El dueño del proyecto no programa: explicarle en español rioplatense, simple y paso a paso.
- Toda la interfaz está en **español** (Argentina, voseo). Identidad visual: verde `#12a594`/`#067a6f`,
  azul marino `#00244d`, tipografía Inter (variables en `src/app/globals.css`).

## Arquitectura

- **Next.js 16 + TypeScript**, componentes **shadcn/ui** (`src/components/ui/`), tablas con **AG Grid Community**.
- **Supabase**: base de datos, usuarios y permisos (RLS). Esquema en `supabase/migrations/` (correrlas en orden
  en el SQL Editor de Supabase; el usuario lo hace a mano, darle el SQL listo para pegar).
- **Vercel**: cada push a `main` publica en Production. El entorno Preview tiene `NEXT_PUBLIC_MODO_DEMO=1`.
- **Modo demo**: sin variables de Supabase (o con `NEXT_PUBLIC_MODO_DEMO=1`) usa `src/lib/datos-ejemplo.ts`
  en memoria y muestra un selector "ver la app como…" para probar permisos. Todo debe funcionar en ambos modos.

### Capa de datos

- `src/lib/datos.ts`: lectura y reglas de visibilidad. En cada pedido carga **una vez** los datos visibles
  para la persona (con Supabase vienen filtrados por RLS) y las funciones `get…` trabajan sobre eso.
  - En páginas: llamar primero a `await getUsuarioActual()`; después se pueden usar las funciones síncronas.
  - En acciones del servidor: van envueltas por `envolver()` en `src/app/acciones.ts`, que usa `conDatos()`.
- `src/lib/escritura.ts`: escrituras (Supabase o memoria). Lo del propio usuario va con su sesión (RLS);
  crear/editar clientes, personas y proyectos va con la clave secreta, **después** de validar permisos en la acción.
- `src/lib/supabase/lectura.ts`: mapeo de columnas snake_case a los tipos de `src/lib/types.ts`.
- `src/app/acciones.ts`: todas las acciones (validan permisos y datos; devuelven `{ error }` si algo falla).
- `src/app/acciones-sesion.ts`: login, contraseña, enlaces de acceso.

### Reglas de permisos (iguales en la app y en la base)

- admin: todo. consultor: proyectos de cuyo equipo forma parte. directivo: todos los de su organización.
  integrante: los proyectos de cuyo equipo forma parte; solo actualiza sus tareas.
- La gente del cliente nunca ve lo marcado como `interno`.
- Si se agrega una regla en la app, agregarla también en SQL (RLS) con una migración nueva, y viceversa.
- Las funciones de permisos viven en el esquema `privado` (no se publica en la API). Las funciones nuevas
  van ahí, con `security definer set search_path = public, privado`. Desde la 0004 la base además controla:
  referencias del mismo proyecto, responsables del equipo, "creado/subido por" no falsificables, nada se muda
  de proyecto, solo el admin borra proyectos, enlaces solo `https://`.
- Fichas de personas (migración 0005): `persona_datos` y `persona_ausencias` solo las edita su dueño (ni el admin);
  lo "interno" ahí lo ven BIORG y la propia persona. `persona_notas`: solo BIORG, y nunca las notas sobre uno mismo.
  "Quién ve a quién" vive en `privado.puede_ver_persona` (y en `puedeVerPersona` de `datos.ts`).
  Las tablas nuevas se leen como opcionales en `lectura.ts` (si falta la migración, la app sigue andando).
- Buscar horario (migración 0007, `src/lib/disponibilidad.ts`, página `/buscar-horario`): datos `calendario`
  (dirección iCal de solo disponible/ocupado; varios por persona; **solo los ve su dueño**, ni el admin) y `horario`
  (JSON `{"dias":[…],"desde":"HH:MM","hasta":"HH:MM"}`, uno por persona). Para calcular huecos el servidor lee
  calendarios, horarios y ausencias con la clave secreta, **después** de validar que quien busca ve a esas personas
  (equipo de un proyecto visible), y nunca devuelve direcciones ni detalles. Solo se descargan calendarios de
  Google, Outlook o iCloud (`normalizarCalendario` en `src/lib/horario.ts`). Hora de Argentina fija (UTC−3).
  En modo demo no se descargan calendarios: se generan ocupados de ejemplo.
- Los enlaces de acceso de alguien que ya entró alguna vez (y cambiarle el email) solo los genera el admin.
  Las acciones sensibles quedan en la tabla `auditoria` (`E.registrarAuditoria`).
- Errores: solo se muestra el texto de `ErrorParaUsuario` (`src/lib/errores.ts`) o los `raise exception` de la base;
  el resto va a los logs y la persona ve un mensaje genérico.

### Usuarios

- No hay registro público. Al agregar una persona se genera un **enlace de acceso** (invite/recovery con
  `token_hash`) que se comparte por WhatsApp/email; la página `/auth/confirm` pide tocar "Continuar"
  para que las vistas previas de los mensajeros no gasten el enlace.

## Cómo verificar cambios

```bash
npx tsc --noEmit
npm run lint
npm run build
```

- Probar en el navegador con Playwright (ya instalado) contra `npx next start`, en modo demo, usando la
  cookie `demo_usuario` para entrar como cada rol (`p-admin`, `p-cons1`, `p-c1-1` directivo, `p-c1-2` integrante).
- Para probar SQL/RLS: hay PostgreSQL 16 en el entorno; se puede levantar uno temporal y aplicar las
  migraciones sobre un esquema `auth`/`storage` simulado.

### Servidor MCP (Claude como conector)

- `src/app/api/mcp/route.ts`: servidor MCP sin estado (solo POST, respuestas JSON) con el SDK oficial.
  Valida el token de Claude (`verificarToken`: solo tokens OAuth con `client_id`; opcional `MCP_CLIENTES_PERMITIDOS`) y ejecuta todo dentro de `conSesionExterna()`
  (`src/lib/supabase/servidor.ts`): `supabaseUsuario()` y `cargarContexto()` usan ese token en lugar de las cookies,
  así RLS aplica los permisos de la persona.
- `src/lib/mcp/herramientas.ts`: las herramientas. Lecturas con las funciones de `datos.ts` dentro de `conDatos()`;
  escrituras llamando a las acciones de `acciones.ts` con un `FormData` (mismas validaciones que los formularios).
  Sin herramientas de eliminar. Si se agrega una acción nueva a la app, evaluar sumarla acá.
- OAuth: lo emite **Supabase Auth (OAuth Server)**. La app publica `/.well-known/oauth-protected-resource`
  (apunta a `https://<proyecto>.supabase.co/auth/v1`) y la pantalla de permiso `/oauth/consentimiento`
  (Authorization Path en Supabase). El proxy no pide cookies en `/api/mcp` ni `/.well-known/`, y el login
  vuelve a `?siguiente=` después de entrar.
- Modo demo: sin token; `?como=<id>` elige la persona.

## Próximo paso pendiente

- Correr `supabase/migrations/0007_buscar_horario.sql` en el SQL Editor de Supabase (buscar horario).
- Probar la conexión real desde Claude contra Production (requiere activar el OAuth Server en Supabase).
- Posibles herramientas siguientes: editar la ficha propia y cargar ausencias, editar actas de reuniones, completar el análisis de issues (5 porqués),
  comentar, y eliminar (con confirmación).
