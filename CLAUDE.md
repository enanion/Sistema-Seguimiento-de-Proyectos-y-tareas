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

## Próximo paso pendiente

Construir un **servidor MCP dentro de la app** para que Claude pueda leer y cargar datos como el usuario
(con sus permisos), agregable como conector personalizado en Claude. Acciones acordadas: listar/buscar
tareas y proyectos, ver un proyecto, crear y editar tareas y objetivos, registrar reuniones con acta,
abrir issues con su definición, agregar enlaces de Drive. Sin eliminar por ahora. Autenticación por
usuario (OAuth) para que Claude actúe como la persona y respete RLS.
