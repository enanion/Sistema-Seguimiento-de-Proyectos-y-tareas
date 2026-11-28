# Sistema de Seguimiento de Proyectos y Tareas

Aplicación web de BIORG para gestionar el trabajo de consultoría con los clientes:
proyectos, objetivos, tareas con responsables y fechas, documentos y entregables,
con acceso por persona según su rol. El plan completo está en [`PLAN.md`](PLAN.md).

## Estado actual (Etapa 1, en curso)

Con Supabase configurado, cada persona entra con su usuario y los datos se guardan en la base. Sin configurar, funciona en modo demo con datos de ejemplo:

- **Inicio:** resumen de tus tareas, avance de cada proyecto e issues abiertos.
- **Calendario:** reuniones, visitas y vencimientos del mes, con filtros.
- **Mis tareas:** tabla tipo Excel (AG Grid) con búsqueda, filtros, cambio de estado y exportación a CSV.
- **Proyecto:**
  - *Objetivos* con su plazo, tareas, entregables y bloqueos.
  - *Línea de tiempo* de reuniones, visitas y entregas, con acta, archivos, tareas y comentarios.
  - *Issues* con definición del problema, evidencia, 5 porqués, causa raíz y acciones.
  - *Documentos*: enlaces a Google Drive clasificados (carpetas, material del cliente, trabajo en curso, actas, entregables, evidencia), con accesos rápidos a las carpetas del proyecto.
  - *Equipo* BIORG y del cliente.
- **Issues:** todos los problemas abiertos, para la reunión semanal.
- **Clientes:** el administrador crea clientes; en cada cliente se cargan personas y proyectos con su equipo.
- **Equipo BIORG:** el administrador suma consultores.
- **Interno / compartido:** lo interno solo lo ve el equipo BIORG.
- **Mi perfil:** cada persona elige un emoji y un color para su avatar (menú de abajo a la izquierda).
- **Editar y eliminar:** lápiz y tacho en cada elemento, según los permisos de cada persona; eliminar pide confirmación.
- **Permisos por rol:** abajo a la izquierda hay un selector *"Demo: ver la app como…"* para
  ver la aplicación como cada persona (consultor, directivo, integrante) y comprobar qué ve cada una.

Los cambios de la demo se guardan en memoria y se pierden al reiniciar el servidor.
Los enlaces de los datos de ejemplo son ficticios y no abren documentos reales.

## Tecnología

- [Next.js 16](https://nextjs.org) + TypeScript
- [shadcn/ui](https://ui.shadcn.com) para botones, formularios, menús y ventanas
- [AG Grid Community](https://www.ag-grid.com) para las tablas
- [Supabase](https://supabase.com) para base de datos, usuarios y permisos
- Google Drive para los archivos: la plataforma guarda y ordena los enlaces
- [Vercel](https://vercel.com) para publicar

## Configuración de Supabase

Sin estas variables la app funciona en **modo demo** (datos de ejemplo en memoria, con selector de usuario).
También se puede forzar el modo demo con `NEXT_PUBLIC_MODO_DEMO=1`; en Vercel se carga solo para el entorno
*Preview*, así las versiones de prueba muestran los datos de ejemplo y *Production* usa Supabase.

| Variable | Dónde se obtiene |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → Data API → Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys → Publishable key (o *anon*) |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → Secret key (o *service_role*). **Nunca compartirla.** |

Pasos en Supabase:

1. Correr en el SQL Editor, en orden, los archivos de `supabase/migrations/`.
2. Authentication → Sign In / Providers: desactivar "Allow new users to sign up" (solo se entra por invitación).
3. Authentication → URL Configuration: Site URL = la dirección de la app; Redirect URLs = la dirección + `/**`.
4. Crear el primer usuario en Authentication → Users y darle rol de administrador:
   ```sql
   insert into personas (id, nombre, email, rol)
   select id, 'Nombre y Apellido', email, 'admin' from auth.users where email = 'email@ejemplo.com';
   ```

**Invitaciones:** al agregar una persona, la app genera un enlace personal (de un solo uso, vence en 24 h)
para mandarle por WhatsApp o email; con él elige su contraseña. El botón con la llave junto a cada persona
genera un enlace nuevo (sirve también si olvidó la contraseña).

## Conectar Claude (servidor MCP)

La app tiene un servidor MCP en `/api/mcp` para usarla desde Claude como **conector personalizado**.
Cada persona se conecta con **su propio usuario**: Claude ve y hace lo mismo que esa persona, con sus permisos.

Qué puede hacer Claude: ver quién está conectado, listar y buscar proyectos y tareas, ver un proyecto completo,
crear y editar tareas y objetivos, registrar reuniones con su acta (y las tareas que surgieron), abrir issues
con su definición y agregar enlaces de Drive. **No puede eliminar nada.**

Pasos en Supabase (una sola vez):

1. Authentication → **OAuth Server**: activarlo.
   - *Authorization Path*: `/oauth/consentimiento`
   - Activar el registro dinámico de aplicaciones (*Dynamic client registration* / *Allow dynamic OAuth apps*).
2. Authentication → URL Configuration: revisar que *Site URL* sea la dirección de Production de la app.

Pasos en Claude (cada persona):

1. Configuración → Conectores → **Agregar conector personalizado**.
2. Nombre: `BIORG`. URL: `https://<dirección-de-la-app>/api/mcp`.
3. Tocar *Conectar*: se abre la app, se inicia sesión y se toca **Permitir**.

En modo demo (Preview) el servidor MCP no pide inicio de sesión y usa los datos de ejemplo;
con `/api/mcp?como=p-c1-2` se elige la persona.

## Cómo correrla en una computadora

Requiere [Node.js](https://nodejs.org) 20 o superior.

```bash
npm install
npm run dev
```

Después abrir http://localhost:3000.

## Estructura

| Carpeta | Qué hay |
|---|---|
| `src/app/(app)/` | Pantallas: inicio, mis tareas, proyectos, issues, clientes |
| `src/app/acciones.ts` | Acciones del servidor (tareas, objetivos, reuniones, issues, archivos, comentarios) con control de permisos |
| `src/components/` | Componentes propios (menú lateral, formularios, editor de issues, tabla de tareas) |
| `src/components/ui/` | Componentes de shadcn/ui |
| `src/lib/datos.ts` | Lectura de datos y reglas de visibilidad (Supabase o modo demo) |
| `src/lib/escritura.ts` | Escrituras (Supabase o modo demo) |
| `src/lib/supabase/` | Conexión con Supabase |
| `src/proxy.ts` | Renueva la sesión y manda al login a quien no inició sesión |
| `src/lib/datos-ejemplo.ts` | Datos de ejemplo (ficticios) |
| `supabase/migrations/` | Esquema de la base de datos con permisos por rol (Row Level Security) |
| `public/brand/` | Logo de BIORG |
