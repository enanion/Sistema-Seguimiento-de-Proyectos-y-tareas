import "server-only";

// Herramientas del servidor MCP: lo que Claude puede hacer en la plataforma en nombre de la persona.
// - Las lecturas usan las mismas funciones que las pantallas (src/lib/datos.ts), con los mismos filtros de permisos.
// - Las escrituras llaman a las mismas acciones que los formularios (src/app/acciones.ts), que validan permisos y datos.
// - Todo corre con la sesión de la persona (ver src/app/api/mcp/route.ts), así que la base vuelve a controlar con RLS.
// Por ahora no hay herramientas para eliminar.

import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import * as A from "@/app/acciones";
import {
  cargaDeTrabajo,
  conDatos,
  filtrarTareas,
  getAusencias,
  getDatosPersona,
  getNotasPersona,
  getPersonaVisible,
  getProyectosDePersona,
  getProyectoSinControl,
  puedeVerProyecto,
  getArchivos,
  getClienteSinControl,
  getEquipo,
  getEventos,
  getIssues,
  getObjetivo,
  getObjetivos,
  getProyecto,
  getProyectosVisibles,
  getTarea,
  getTareasVisibles,
  getUsuarioActual,
  nombreDe,
  puedeEditarProyecto,
} from "@/lib/datos";
import { mensajeDeError } from "@/lib/errores";
import { buscarHorario, hoyArgentina } from "@/lib/disponibilidad";
import { fechaLocal, horaLocal, textoHorario } from "@/lib/horario";
import { estaVencida, hoyISO, progreso } from "@/lib/formato";
import {
  CATEGORIA_ARCHIVO_LABEL,
  ESTADO_ISSUE_LABEL,
  ESTADO_PROYECTO_LABEL,
  ESTADO_TAREA_LABEL,
  ORIGEN_PROBLEMA_LABEL,
  ROL_LABEL,
  TIPO_DATO_LABEL,
  TIPO_EVENTO_LABEL,
  esBiorg,
  type Persona,
  type Tarea,
} from "@/lib/types";

// ---------- Utilidades ----------

const claves = <T extends Record<string, unknown>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Usá el formato AAAA-MM-DD");
const visibilidad = z
  .enum(["interno", "compartido"])
  .optional()
  .describe('"interno" solo lo ve el equipo BIORG; "compartido" también lo ve el cliente. Si no se indica: compartido. La gente del cliente solo puede crear cosas compartidas.');

function respuesta(datos: unknown): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(datos, null, 2) }] };
}

function falla(mensaje: string): CallToolResult {
  return { content: [{ type: "text", text: mensaje }], isError: true };
}

/** Ejecuta una herramienta y convierte cualquier error en un mensaje legible para Claude. */
async function intentar(fn: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await fn();
  } catch (e) {
    console.error("MCP:", e);
    return falla(mensajeDeError(e));
  }
}

/** Lee con los datos visibles para la persona. */
const leer = <R>(fn: () => Promise<R>) => conDatos(fn);

/** Arma el FormData que esperan las acciones de la app. */
function formulario(campos: Record<string, string | string[] | undefined>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) {
    if (v === undefined) continue;
    for (const x of Array.isArray(v) ? v : [v]) fd.append(k, x);
  }
  return fd;
}

const normal = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const coincide = (busqueda: string | undefined, ...textos: (string | undefined)[]) =>
  !busqueda || textos.some((t) => t && normal(t).includes(normal(busqueda)));

function persona(p: Persona) {
  return { id: p.id, nombre: p.nombre, rol: ROL_LABEL[p.rol], equipo: esBiorg(p) ? "BIORG" : "Cliente", puesto: p.puesto };
}

function tareaResumen(t: Tarea, base: string) {
  return {
    id: t.id,
    titulo: t.titulo,
    estado: ESTADO_TAREA_LABEL[t.estado],
    responsable: nombreDe(t.responsableId),
    responsableId: t.responsableId,
    fechaLimite: t.fechaLimite,
    vencida: estaVencida(t),
    visibilidad: t.visibilidad,
    objetivoId: t.objetivoId,
    issueId: t.issueId,
    reunionId: t.eventoId,
    enlace: `${base}/proyectos/${t.proyectoId}`,
  };
}

// ---------- Registro de herramientas ----------

/** base: dirección de la app (por ejemplo https://seguimiento.vercel.app), para devolver enlaces. */
export function registrarHerramientas(server: McpServer, base: string) {
  const soloLectura = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
  const escritura = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

  server.registerTool(
    "quien_soy",
    {
      title: "Quién soy",
      description: "Muestra con qué persona está conectada la plataforma, su rol y en qué proyectos participa. Los permisos de Claude son los de esta persona.",
      inputSchema: {},
      annotations: soloLectura,
    },
    () =>
      intentar(() =>
        leer(async () => {
          const u = await getUsuarioActual();
          const proyectos = await getProyectosVisibles();
          return respuesta({
            ...persona(u),
            email: u.email,
            cliente: u.clienteId ? getClienteSinControl(u.clienteId)?.nombre : undefined,
            proyectosVisibles: proyectos.map((p) => ({ id: p.id, nombre: p.nombre })),
            hoy: hoyISO(),
          });
        }),
      ),
  );

  server.registerTool(
    "listar_proyectos",
    {
      title: "Listar proyectos",
      description: "Lista los proyectos que la persona puede ver, con su cliente, estado, fechas y avance. Se puede filtrar por texto y por estado.",
      inputSchema: {
        busqueda: z.string().optional().describe("Texto a buscar en el nombre, la descripción o el cliente."),
        estado: z.enum(claves(ESTADO_PROYECTO_LABEL)).optional(),
      },
      annotations: soloLectura,
    },
    ({ busqueda, estado }) =>
      intentar(() =>
        leer(async () => {
          const u = await getUsuarioActual();
          const lista = (await getProyectosVisibles())
            .map((p) => ({ p, cliente: getClienteSinControl(p.clienteId)?.nombre ?? "" }))
            .filter(({ p, cliente }) => (!estado || p.estado === estado) && coincide(busqueda, p.nombre, p.descripcion, cliente))
            .map(({ p, cliente }) => {
              const tareas = filtrarTareas(u, { proyectoId: p.id });
              return {
                id: p.id,
                nombre: p.nombre,
                cliente,
                estado: ESTADO_PROYECTO_LABEL[p.estado],
                fechaInicio: p.fechaInicio,
                fechaFin: p.fechaFin,
                responsable: nombreDe(p.responsableId),
                avance: `${progreso(tareas)}%`,
                tareasPendientes: tareas.filter((t) => t.estado !== "hecha").length,
                tareasVencidas: tareas.filter(estaVencida).length,
                enlace: `${base}/proyectos/${p.id}`,
              };
            });
          return respuesta({ cantidad: lista.length, proyectos: lista });
        }),
      ),
  );

  server.registerTool(
    "ver_proyecto",
    {
      title: "Ver un proyecto",
      description:
        "Muestra todo lo que la persona puede ver de un proyecto: equipo (con sus ids, para elegir responsables), objetivos con sus tareas, issues, reuniones con su acta y documentos.",
      inputSchema: { proyectoId: z.string().describe("Id del proyecto (sale de listar_proyectos).") },
      annotations: soloLectura,
    },
    ({ proyectoId }) =>
      intentar(() =>
        leer(async () => {
          const u = await getUsuarioActual();
          const p = await getProyecto(proyectoId);
          if (!p) return falla("Proyecto no encontrado o sin permiso para verlo.");
          const tareas = filtrarTareas(u, { proyectoId: p.id });
          return respuesta({
            id: p.id,
            nombre: p.nombre,
            cliente: getClienteSinControl(p.clienteId)?.nombre,
            descripcion: p.descripcion,
            estado: ESTADO_PROYECTO_LABEL[p.estado],
            fechaInicio: p.fechaInicio,
            fechaFin: p.fechaFin,
            responsable: nombreDe(p.responsableId),
            avance: `${progreso(tareas)}%`,
            puedoEditar: puedeEditarProyecto(u, p),
            enlace: `${base}/proyectos/${p.id}`,
            equipo: getEquipo(p).map((x) => ({ ...persona(x), rolEnProyecto: p.rolesEquipo?.[x.id] })),
            objetivos: getObjetivos(p.id).map((o) => ({
              id: o.id,
              titulo: o.titulo,
              descripcion: o.descripcion,
              responsable: nombreDe(o.responsableId),
              responsableId: o.responsableId,
              fechaInicio: o.fechaInicio,
              fechaLimite: o.fechaLimite,
              tareas: tareas.filter((t) => t.objetivoId === o.id).map((t) => tareaResumen(t, base)),
            })),
            otrasTareas: tareas.filter((t) => !t.objetivoId).map((t) => tareaResumen(t, base)),
            issues: getIssues(u, p.id).map((i) => ({
              id: i.id,
              titulo: i.titulo,
              estado: ESTADO_ISSUE_LABEL[i.estado],
              responsable: nombreDe(i.responsableId),
              fecha: i.fecha,
              visibilidad: i.visibilidad,
              definicion: i.definicion,
              porques: i.porques,
              causaRaiz: i.causaRaiz,
              enlace: `${base}/issues/${i.id}`,
            })),
            reuniones: getEventos(u, p.id).map((e) => ({
              id: e.id,
              tipo: TIPO_EVENTO_LABEL[e.tipo],
              titulo: e.titulo,
              fecha: e.fecha,
              participantes: e.participanteIds.map(nombreDe),
              acta: e.resumen,
              visibilidad: e.visibilidad,
            })),
            documentos: getArchivos(u, { proyectoId: p.id }).map((a) => ({
              id: a.id,
              nombre: a.nombre,
              url: a.url,
              categoria: CATEGORIA_ARCHIVO_LABEL[a.categoria],
              estado: a.estado,
              visibilidad: a.visibilidad,
              agregadoPor: nombreDe(a.subidoPorId),
              fecha: a.fecha,
            })),
          });
        }),
      ),
  );

  server.registerTool(
    "ver_persona",
    {
      title: "Ver la ficha de una persona",
      description:
        "Muestra la ficha de una persona: sus datos de contacto, enlace para reservar una reunión, datos para facturar y documentos (los que la persona puede ver), en qué proyectos participa, sus tareas abiertas, sus ausencias y, para el equipo BIORG, las notas internas sobre ella. Los ids salen del equipo en ver_proyecto.",
      inputSchema: { personaId: z.string().describe("Id de la persona (sale del equipo en ver_proyecto, o de quien_soy).") },
      annotations: soloLectura,
    },
    ({ personaId }) =>
      intentar(() =>
        leer(async () => {
          const u = await getUsuarioActual();
          const x = await getPersonaVisible(personaId);
          if (!x) return falla("Persona no encontrada o sin permiso para verla.");
          const carga = cargaDeTrabajo(u, x.id);
          return respuesta({
            ...persona(x),
            email: x.email,
            cliente: x.clienteId ? getClienteSinControl(x.clienteId)?.nombre : undefined,
            enlace: `${base}/personas/${x.id}`,
            datos: getDatosPersona(u, x.id).map((d) => ({
              tipo: TIPO_DATO_LABEL[d.tipo],
              aclaracion: d.etiqueta || undefined,
              valor: d.valor,
              visibilidad: d.visibilidad,
            })),
            proyectos: getProyectosDePersona(x.id)
              .filter((p) => puedeVerProyecto(u, p))
              .map((p) => ({
                id: p.id,
                nombre: p.nombre,
                cliente: getClienteSinControl(p.clienteId)?.nombre,
                estado: ESTADO_PROYECTO_LABEL[p.estado],
                rolEnProyecto: p.rolesEquipo?.[x.id],
                esResponsable: p.responsableId === x.id,
              })),
            cargaDeTrabajo: {
              pendientes: carga.pendientes,
              enCurso: carga.enCurso,
              vencidas: carga.vencidas,
              hechas: carga.hechas,
              tareasAbiertas: carga.abiertas.map((t) => ({ ...tareaResumen(t, base), proyecto: getProyectoSinControl(t.proyectoId)?.nombre })),
            },
            ausencias: getAusencias(u, x.id).map((a) => ({ desde: a.desde, hasta: a.hasta, motivo: a.motivo })),
            notasInternas: getNotasPersona(u, x.id).map((n) => ({ autor: nombreDe(n.autorId), fecha: n.fecha, texto: n.texto })),
          });
        }),
      ),
  );

  server.registerTool(
    "buscar_horario",
    {
      title: "Buscar horario para una reunión",
      description:
        "Busca los huecos en que todas las personas elegidas de un proyecto están libres, según sus calendarios conectados (solo disponible/ocupado), su horario de reuniones y sus ausencias. Devuelve también los huecos en que falta una sola persona. Horario de Argentina. Para registrar la reunión elegida, usá registrar_reunion.",
      inputSchema: {
        proyectoId: z.string(),
        personaIds: z.array(z.string()).optional().describe("Ids de las personas del equipo (salen de ver_proyecto). Si no se indica: todo el equipo."),
        duracionMinutos: z.number().int().min(15).max(240).optional().describe("Por defecto: 60."),
        dias: z.number().int().min(1).max(28).optional().describe("Cuántos días revisar desde la fecha de inicio. Por defecto: 14."),
        desde: fecha.optional().describe("Fecha desde la que buscar. Por defecto: hoy."),
      },
      annotations: soloLectura,
    },
    ({ proyectoId, personaIds, duracionMinutos = 60, dias = 14, desde }) =>
      intentar(() =>
        leer(async () => {
          const p = await getProyecto(proyectoId);
          if (!p) return falla("Proyecto no encontrado o sin permiso para verlo.");
          const equipo = getEquipo(p);
          const personas = personaIds?.length ? equipo.filter((x) => personaIds.includes(x.id)) : equipo;
          if (personas.length < 2) return falla("Elegí al menos dos personas del equipo del proyecto.");
          const hoy = hoyArgentina();
          const inicio = desde && desde > hoy ? desde : hoy;
          const r = await buscarHorario(personas, inicio, dias, duracionMinutos);
          const ventana = (v: { desde: number; hasta: number }) => ({ fecha: fechaLocal(v.desde), desde: horaLocal(v.desde), hasta: horaLocal(v.hasta) });
          return respuesta({
            zonaHoraria: "America/Argentina/Buenos_Aires",
            duracionMinutos,
            personas: r.personas.map((x) => ({
              nombre: x.nombre,
              horario: textoHorario(x.horario) + (x.horarioPorDefecto ? " (no lo cargó; se usa el de por defecto)" : ""),
              calendariosConectados: x.calendarios,
              calendariosConError: x.errores.map((e) => e.etiqueta),
              diasAusente: x.diasAusente,
            })),
            todosLibres: r.ventanas.map(ventana),
            faltaUnaPersona: r.casi.slice(0, 40).map((v) => ({ ...ventana(v), falta: r.personas.find((x) => x.id === v.faltaId)?.nombre })),
            enlace: `${base}/buscar-horario?proyecto=${p.id}`,
          });
        }),
      ),
  );

  server.registerTool(
    "buscar_tareas",
    {
      title: "Buscar tareas",
      description: "Busca entre las tareas que la persona puede ver, en todos sus proyectos o en uno. Filtra por texto, responsable, estado y vencimiento.",
      inputSchema: {
        busqueda: z.string().optional().describe("Texto a buscar en el título, el proyecto, el cliente o el origen (objetivo, issue o reunión)."),
        proyectoId: z.string().optional(),
        responsable: z.string().optional().describe('Id de la persona responsable, o "yo" para las tareas propias.'),
        estado: z.enum(claves(ESTADO_TAREA_LABEL)).optional(),
        soloVencidas: z.boolean().optional().describe("Solo las que pasaron su fecha límite y no están hechas."),
        limite: z.number().int().min(1).max(500).optional().describe("Máximo de resultados (por defecto 100)."),
      },
      annotations: soloLectura,
    },
    ({ busqueda, proyectoId, responsable, estado, soloVencidas, limite }) =>
      intentar(() =>
        leer(async () => {
          const u = await getUsuarioActual();
          const responsableId = responsable === "yo" ? u.id : responsable;
          const lista = (await getTareasVisibles())
            .filter(
              (t) =>
                (!proyectoId || t.proyectoId === proyectoId) &&
                (!responsableId || t.responsableId === responsableId) &&
                (!estado || t.estado === estado) &&
                (!soloVencidas || estaVencida(t)) &&
                coincide(busqueda, t.titulo, t.proyecto, t.cliente, t.origen),
            )
            .sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite));
          return respuesta({
            cantidad: lista.length,
            tareas: lista.slice(0, limite ?? 100).map((t) => ({
              ...tareaResumen(t, base),
              proyecto: t.proyecto,
              proyectoId: t.proyectoId,
              cliente: t.cliente,
              origen: t.origen || undefined,
            })),
          });
        }),
      ),
  );

  server.registerTool(
    "crear_tarea",
    {
      title: "Crear tarea",
      description:
        "Crea una tarea en un proyecto. El responsable tiene que ser del equipo del proyecto (ver_proyecto muestra los ids). Puede colgar de un objetivo, de un issue o de una reunión.",
      inputSchema: {
        proyectoId: z.string(),
        titulo: z.string().min(1).describe("Qué hay que hacer."),
        responsableId: z.string(),
        fechaLimite: fecha,
        objetivoId: z.string().optional(),
        issueId: z.string().optional(),
        reunionId: z.string().optional().describe("Id de la reunión de la que surgió la tarea."),
        visibilidad,
      },
      annotations: escritura,
    },
    ({ reunionId, ...a }) =>
      intentar(async () => {
        const r = await A.nuevaTarea(formulario({ ...a, eventoId: reunionId }));
        if (r.error) return falla(r.error);
        return respuesta({ ok: true, id: r.id, mensaje: "Tarea creada", enlace: `${base}/proyectos/${a.proyectoId}` });
      }),
  );

  server.registerTool(
    "editar_tarea",
    {
      title: "Editar tarea",
      description:
        "Cambia una tarea: estado, título, responsable, fecha límite o visibilidad. Indicá solo lo que cambia. Quien no puede editar el proyecto (integrante) solo puede cambiar el estado de sus propias tareas.",
      inputSchema: {
        tareaId: z.string(),
        estado: z.enum(claves(ESTADO_TAREA_LABEL)).optional(),
        titulo: z.string().min(1).optional(),
        responsableId: z.string().optional(),
        fechaLimite: fecha.optional(),
        visibilidad,
      },
      annotations: { ...escritura, idempotentHint: true },
    },
    ({ tareaId, estado, ...cambios }) =>
      intentar(async () => {
        const t = await leer(async () => {
          const u = await getUsuarioActual();
          const tarea = getTarea(tareaId);
          // Solo si la persona puede verla.
          return tarea && filtrarTareas(u, { proyectoId: tarea.proyectoId }).some((x) => x.id === tarea.id) ? tarea : undefined;
        });
        if (!t) return falla("Tarea no encontrada o sin permiso para verla.");

        const hayCambios = Object.values(cambios).some((v) => v !== undefined);
        if (!hayCambios && !estado) return falla("No indicaste nada para cambiar.");
        if (hayCambios) {
          const r = await A.editarTarea(
            formulario({
              id: t.id,
              titulo: cambios.titulo ?? t.titulo,
              responsableId: cambios.responsableId ?? t.responsableId,
              fechaLimite: cambios.fechaLimite ?? t.fechaLimite,
              visibilidad: cambios.visibilidad ?? t.visibilidad,
            }),
          );
          if (r.error) return falla(r.error);
        }
        if (estado && estado !== t.estado) {
          const r = await A.cambiarEstadoTarea(t.id, estado);
          if (r.error) return falla(r.error);
        }
        return respuesta({ ok: true, id: t.id, mensaje: "Tarea actualizada", enlace: `${base}/proyectos/${t.proyectoId}` });
      }),
  );

  server.registerTool(
    "crear_objetivo",
    {
      title: "Crear objetivo",
      description: "Crea un objetivo en un proyecto, con responsable del equipo y fechas de inicio y límite.",
      inputSchema: {
        proyectoId: z.string(),
        titulo: z.string().min(1),
        descripcion: z.string().optional(),
        responsableId: z.string(),
        fechaInicio: fecha,
        fechaLimite: fecha,
      },
      annotations: escritura,
    },
    (a) =>
      intentar(async () => {
        const r = await A.nuevoObjetivo(formulario(a));
        if (r.error) return falla(r.error);
        return respuesta({ ok: true, id: r.id, mensaje: "Objetivo creado", enlace: `${base}/proyectos/${a.proyectoId}` });
      }),
  );

  server.registerTool(
    "editar_objetivo",
    {
      title: "Editar objetivo",
      description: "Cambia un objetivo: título, descripción, responsable o fechas. Indicá solo lo que cambia.",
      inputSchema: {
        objetivoId: z.string(),
        titulo: z.string().min(1).optional(),
        descripcion: z.string().optional(),
        responsableId: z.string().optional(),
        fechaInicio: fecha.optional(),
        fechaLimite: fecha.optional(),
      },
      annotations: { ...escritura, idempotentHint: true },
    },
    ({ objetivoId, ...c }) =>
      intentar(async () => {
        const o = await leer(async () => {
          await getUsuarioActual();
          const obj = getObjetivo(objetivoId);
          return obj && (await getProyecto(obj.proyectoId)) ? obj : undefined;
        });
        if (!o) return falla("Objetivo no encontrado o sin permiso para verlo.");
        const r = await A.editarObjetivo(
          formulario({
            id: o.id,
            titulo: c.titulo ?? o.titulo,
            descripcion: c.descripcion ?? o.descripcion,
            responsableId: c.responsableId ?? o.responsableId,
            fechaInicio: c.fechaInicio ?? o.fechaInicio,
            fechaLimite: c.fechaLimite ?? o.fechaLimite,
          }),
        );
        if (r.error) return falla(r.error);
        return respuesta({ ok: true, id: o.id, mensaje: "Objetivo actualizado", enlace: `${base}/proyectos/${o.proyectoId}` });
      }),
  );

  server.registerTool(
    "registrar_reunion",
    {
      title: "Registrar reunión con acta",
      description:
        "Registra en la línea de tiempo del proyecto una reunión (u otro evento: visita, entrega, taller) con su acta: qué se habló y qué se decidió. Opcionalmente crea las tareas que surgieron.",
      inputSchema: {
        proyectoId: z.string(),
        titulo: z.string().min(1),
        fecha,
        acta: z.string().describe("Acta o resumen de la reunión. Se puede usar texto con saltos de línea."),
        tipo: z.enum(claves(TIPO_EVENTO_LABEL)).optional().describe("Por defecto: reunion."),
        participanteIds: z.array(z.string()).optional().describe("Ids de personas del equipo del proyecto que participaron."),
        visibilidad,
        tareas: z
          .array(z.object({ titulo: z.string().min(1), responsableId: z.string(), fechaLimite: fecha }))
          .optional()
          .describe("Tareas que surgieron de la reunión. Tienen la misma visibilidad que la reunión."),
      },
      annotations: escritura,
    },
    (a) =>
      intentar(async () => {
        const r = await A.nuevoEvento(
          formulario({
            proyectoId: a.proyectoId,
            tipo: a.tipo ?? "reunion",
            titulo: a.titulo,
            fecha: a.fecha,
            resumen: a.acta,
            participanteIds: a.participanteIds,
            visibilidad: a.visibilidad,
          }),
        );
        if (r.error) return falla(r.error);
        const tareas = [];
        for (const t of a.tareas ?? []) {
          const rt = await A.nuevaTarea(
            formulario({ ...t, proyectoId: a.proyectoId, eventoId: r.id, visibilidad: a.visibilidad }),
          );
          tareas.push(rt.error ? { titulo: t.titulo, error: rt.error } : { titulo: t.titulo, id: rt.id });
        }
        return respuesta({
          ok: true,
          id: r.id,
          mensaje: "Reunión registrada",
          tareas: tareas.length ? tareas : undefined,
          enlace: `${base}/proyectos/${a.proyectoId}?tab=linea`,
        });
      }),
  );

  server.registerTool(
    "abrir_issue",
    {
      title: "Abrir issue",
      description:
        "Reporta un problema que bloquea el avance del proyecto, con su definición (separando hechos de opiniones). Cualquiera que vea el proyecto puede abrir un issue. El análisis de causas (5 porqués) se sigue en la app.",
      inputSchema: {
        proyectoId: z.string(),
        titulo: z.string().min(1),
        responsableId: z.string().optional().describe("Persona del equipo que se encarga. Si no se indica, quien lo abre."),
        objetivoId: z.string().optional().describe("Objetivo que está bloqueando."),
        tareaBloqueadaId: z.string().optional(),
        visibilidad,
        definicion: z
          .object({
            esperado: z.string().optional().describe("¿Qué debería pasar? El estándar, la meta o lo acordado."),
            real: z.string().optional().describe("¿Qué pasa en realidad? Un hecho que se pueda ver o medir, no una opinión."),
            donde: z.string().optional().describe("¿Dónde ocurre? Área, proceso, máquina, producto, cliente."),
            cuando: z.string().optional().describe("¿Desde cuándo o cuándo ocurre?"),
            magnitud: z.string().optional().describe("¿Cuánto o con qué frecuencia?"),
            origen: z.enum(claves(ORIGEN_PROBLEMA_LABEL)).optional().describe(
              `Cómo se detectó: ${Object.entries(ORIGEN_PROBLEMA_LABEL).map(([k, v]) => `${k} = ${v}`).join("; ")}.`,
            ),
          })
          .optional(),
      },
      annotations: escritura,
    },
    ({ definicion, ...a }) =>
      intentar(async () => {
        const r = await A.nuevoIssue(formulario({ ...a, ...definicion }));
        if (r.error) return falla(r.error);
        return respuesta({ ok: true, id: r.id, mensaje: "Issue abierto", enlace: `${base}/issues/${r.id}` });
      }),
  );

  server.registerTool(
    "agregar_enlace",
    {
      title: "Agregar enlace de Drive",
      description:
        "Agrega a un proyecto el enlace a un documento o carpeta (Google Drive u otro sitio con https). Los archivos quedan en Drive; la plataforma guarda el enlace y lo ordena. Puede asociarse a un objetivo, una reunión o un issue.",
      inputSchema: {
        proyectoId: z.string(),
        url: z.string().describe("Dirección completa, que empiece con https://"),
        nombre: z.string().optional().describe("Nombre para mostrar. Si no se indica, se usa el tipo de enlace."),
        categoria: z.enum(claves(CATEGORIA_ARCHIVO_LABEL)).describe(
          `Qué tipo de documento es: ${Object.entries(CATEGORIA_ARCHIVO_LABEL).map(([k, v]) => `${k} = ${v}`).join("; ")}. Las carpetas solo las cambia quien edita el proyecto.`,
        ),
        estado: z.enum(["borrador", "final"]).optional().describe("Por defecto: final."),
        objetivoId: z.string().optional(),
        reunionId: z.string().optional(),
        issueId: z.string().optional(),
        visibilidad,
      },
      annotations: escritura,
    },
    ({ reunionId, ...a }) =>
      intentar(async () => {
        const r = await A.agregarEnlace(formulario({ ...a, eventoId: reunionId }));
        if (r.error) return falla(r.error);
        return respuesta({ ok: true, id: r.id, mensaje: "Enlace agregado", enlace: `${base}/proyectos/${a.proyectoId}` });
      }),
  );
}
