import "server-only";

// Capa de acceso a datos.
// - Con Supabase configurado: en cada pedido se cargan, una sola vez, los datos que la persona puede ver
//   (la base de datos ya los filtra con sus permisos, RLS). Las escrituras van a Supabase (src/lib/escritura.ts).
// - Sin Supabase (modo demo): se usan los datos de ejemplo en memoria.
// Las reglas de visibilidad de acá son las mismas que aplica la base de datos, como segunda capa de control.

import { AsyncLocalStorage } from "node:async_hooks";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import * as ejemplo from "./datos-ejemplo";
import { MODO_DEMO } from "./supabase/config";
import { getSesionExterna, supabaseUsuario } from "./supabase/servidor";
import { cargarTablas } from "./supabase/lectura";
import {
  ROL_LABEL,
  esBiorg,
  type Archivo,
  type Ausencia,
  type Cliente,
  type Comentario,
  type DatoPersona,
  type Evento,
  type Issue,
  type NotaPersona,
  type Objetivo,
  type Persona,
  type Proyecto,
  type Tarea,
  type TipoEntidad,
  type Visibilidad,
} from "./types";

export const COOKIE_USUARIO_DEMO = "demo_usuario";

export type Tablas = {
  personas: Persona[];
  clientes: Cliente[];
  proyectos: Proyecto[];
  objetivos: Objetivo[];
  tareas: Tarea[];
  eventos: Evento[];
  issues: Issue[];
  archivos: Archivo[];
  comentarios: Comentario[];
  datosPersona: DatoPersona[];
  notasPersona: NotaPersona[];
  ausencias: Ausencia[];
};

type Contexto = { t: Tablas; u: Persona };

// Dónde vive el contexto del pedido actual:
// - al dibujar páginas, en la caché de React (una por pedido);
// - en las acciones del servidor, en un AsyncLocalStorage (ver conDatos).
const almacenAcciones = new AsyncLocalStorage<Contexto>();
const enRender = cache(() => ({ ctx: null as Contexto | null }));

function ctx(): Contexto {
  const c = almacenAcciones.getStore() ?? enRender().ctx;
  if (!c) throw new Error("Datos no cargados: llamá primero a getUsuarioActual() o usá conDatos().");
  return c;
}
const db = () => ctx().t;

async function cargarContexto(): Promise<Contexto> {
  // Los datos dependen de quién entra y de la fecha de hoy: siempre se generan al momento del pedido.
  await connection();
  // Desde el servidor MCP, la persona viene del token de Claude y no de las cookies.
  const externa = getSesionExterna();
  if (MODO_DEMO) {
    const id = externa?.userId ?? (await cookies()).get(COOKIE_USUARIO_DEMO)?.value;
    const u = ejemplo.personas.find((p) => p.id === id) ?? ejemplo.personas.find((p) => p.id === "p-cons1")!;
    return { t: ejemplo, u };
  }
  const sb = await supabaseUsuario();
  let userId = externa?.userId;
  if (!userId) {
    const { data } = await sb.auth.getUser();
    if (!data.user) redirect("/login");
    userId = data.user.id;
  }
  const t = await cargarTablas(sb);
  const u = t.personas.find((p) => p.id === userId);
  if (!u) {
    if (externa) throw new Error("Tu usuario no tiene acceso a la plataforma. Pedile acceso a BIORG.");
    redirect("/sin-acceso");
  }
  return { t, u };
}

const cargarEnRender = cache(cargarContexto);

/** Usuario que está usando la app. En las páginas, además, deja cargados los datos del pedido. */
export async function getUsuarioActual(): Promise<Persona> {
  const enAccion = almacenAcciones.getStore();
  if (enAccion) return enAccion.u;
  const c = await cargarEnRender();
  enRender().ctx = c;
  return c.u;
}

/** Para las acciones del servidor: carga los datos y ejecuta la función con ellos disponibles. */
export async function conDatos<R>(fn: () => Promise<R>): Promise<R> {
  const c = await cargarContexto();
  return almacenAcciones.run(c, fn);
}

export function getPersonas(): Persona[] {
  return db().personas;
}

export function getPersona(id: string): Persona | undefined {
  return db().personas.find((p) => p.id === id);
}

export const nombreDe = (id: string) => getPersona(id)?.nombre ?? "—";

/** Datos para mostrar el avatar de una persona por su id. */
export function avatarDe(id: string): { nombre: string; emoji?: string; color?: Persona["color"] } {
  const p = getPersona(id);
  return { nombre: p?.nombre ?? "—", emoji: p?.emoji, color: p?.color };
}

// ---------- Reglas de visibilidad ----------
//   admin       → todo.
//   consultor   → los proyectos de cuyo equipo forma parte.
//   directivo   → todos los proyectos de su organización.
//   integrante  → los proyectos de cuyo equipo forma parte.
//   Gente del cliente (directivo, integrante) → solo lo "compartido", nunca lo "interno".

export function puedeVerProyecto(u: Persona, p: Proyecto): boolean {
  switch (u.rol) {
    case "admin":
      return true;
    case "directivo":
      return u.clienteId === p.clienteId;
    case "consultor":
    case "integrante":
      return p.participanteIds.includes(u.id);
  }
}

/** Admin, consultor del equipo y directivo pueden crear y editar. El integrante actualiza lo suyo. */
export function puedeEditarProyecto(u: Persona, p: Proyecto): boolean {
  return puedeVerProyecto(u, p) && u.rol !== "integrante";
}

export function puedeVerVisibilidad(u: Persona, v: Visibilidad): boolean {
  return v === "compartido" || esBiorg(u);
}

function verItem(u: Persona, item: { proyectoId: string; visibilidad: Visibilidad }): boolean {
  const p = getProyectoSinControl(item.proyectoId);
  return !!p && puedeVerProyecto(u, p) && puedeVerVisibilidad(u, item.visibilidad);
}

// ---------- Clientes y proyectos ----------

export async function getProyectosVisibles(clienteId?: string): Promise<Proyecto[]> {
  const u = await getUsuarioActual();
  return db().proyectos.filter((p) => puedeVerProyecto(u, p) && (!clienteId || p.clienteId === clienteId));
}

export async function getClientesVisibles(): Promise<Cliente[]> {
  const ids = new Set((await getProyectosVisibles()).map((p) => p.clienteId));
  const u = await getUsuarioActual();
  if (u.clienteId) ids.add(u.clienteId);
  return db().clientes.filter((c) => u.rol === "admin" || ids.has(c.id));
}

export async function getCliente(id: string): Promise<Cliente | undefined> {
  return (await getClientesVisibles()).find((c) => c.id === id);
}

export function getClienteSinControl(id: string): Cliente | undefined {
  return db().clientes.find((c) => c.id === id);
}

export async function getProyecto(id: string): Promise<Proyecto | undefined> {
  const u = await getUsuarioActual();
  const p = db().proyectos.find((p) => p.id === id);
  return p && puedeVerProyecto(u, p) ? p : undefined;
}

export function getProyectoSinControl(id: string): Proyecto | undefined {
  return db().proyectos.find((p) => p.id === id);
}

/** Personas que pueden ser responsables o participantes en un proyecto: su equipo. */
export function getEquipo(p: Proyecto): Persona[] {
  return p.participanteIds.map(getPersona).filter((x) => x !== undefined);
}

// ---------- Objetivos y tareas ----------

export function getObjetivos(proyectoId: string): Objetivo[] {
  return db().objetivos
    .filter((o) => o.proyectoId === proyectoId)
    .sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio));
}

export function getObjetivo(id: string): Objetivo | undefined {
  return db().objetivos.find((o) => o.id === id);
}

/** Tareas visibles para el usuario, filtradas por un campo de origen. */
export function filtrarTareas(u: Persona, filtro: Partial<Pick<Tarea, "proyectoId" | "objetivoId" | "issueId" | "eventoId">>): Tarea[] {
  return db().tareas.filter(
    (t) =>
      verItem(u, t) &&
      Object.entries(filtro).every(([k, v]) => t[k as keyof Tarea] === v),
  );
}

export function getTarea(id: string): Tarea | undefined {
  return db().tareas.find((t) => t.id === id);
}

export type TareaConContexto = Tarea & {
  origen: string;
  proyecto: string;
  cliente: string;
  responsable: string;
};

function conContexto(t: Tarea): TareaConContexto {
  const p = getProyectoSinControl(t.proyectoId)!;
  const origen = t.objetivoId
    ? `Objetivo: ${getObjetivo(t.objetivoId)?.titulo}`
    : t.issueId
      ? `Issue: ${getIssueSinControl(t.issueId)?.titulo}`
      : t.eventoId
        ? `${db().eventos.find((e) => e.id === t.eventoId)?.titulo}`
        : "";
  return {
    ...t,
    origen,
    proyecto: p.nombre,
    cliente: getClienteSinControl(p.clienteId)?.nombre ?? "",
    responsable: nombreDe(t.responsableId),
  };
}

export async function getMisTareas(): Promise<TareaConContexto[]> {
  const u = await getUsuarioActual();
  return db().tareas.filter((t) => t.responsableId === u.id && verItem(u, t)).map(conContexto);
}

export async function getTareasVisibles(): Promise<TareaConContexto[]> {
  const u = await getUsuarioActual();
  return db().tareas.filter((t) => verItem(u, t)).map(conContexto);
}

// ---------- Línea de tiempo ----------

export function getEventos(u: Persona, proyectoId: string): Evento[] {
  return db().eventos
    .filter((e) => e.proyectoId === proyectoId && verItem(u, e))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export function getEvento(id: string): Evento | undefined {
  return db().eventos.find((e) => e.id === id);
}

// ---------- Issues ----------

export function getIssues(u: Persona, proyectoId?: string): Issue[] {
  return db().issues
    .filter((i) => (!proyectoId || i.proyectoId === proyectoId) && verItem(u, i))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export function getIssueSinControl(id: string): Issue | undefined {
  return db().issues.find((i) => i.id === id);
}

export async function getIssue(id: string): Promise<Issue | undefined> {
  const u = await getUsuarioActual();
  const i = getIssueSinControl(id);
  return i && verItem(u, i) ? i : undefined;
}

/** El responsable del issue y quien puede editar el proyecto pueden trabajar el análisis. */
export function puedeEditarIssue(u: Persona, i: Issue): boolean {
  const p = getProyectoSinControl(i.proyectoId);
  return !!p && verItem(u, i) && (puedeEditarProyecto(u, p) || i.responsableId === u.id);
}

// ---------- Archivos ----------

export function getArchivos(u: Persona, filtro: Partial<Pick<Archivo, "proyectoId" | "objetivoId" | "eventoId" | "issueId">>): Archivo[] {
  return db().archivos
    .filter((a) => verItem(u, a) && Object.entries(filtro).every(([k, v]) => a[k as keyof Archivo] === v))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

// ---------- Comentarios ----------

export function getComentarios(u: Persona, entidad: TipoEntidad, entidadId: string): Comentario[] {
  return db().comentarios
    .filter((c) => c.entidad === entidad && c.entidadId === entidadId && puedeVerVisibilidad(u, c.visibilidad))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Proyecto al que pertenece una tarea, issue o evento. */
export function proyectoDeEntidad(entidad: TipoEntidad, id: string): { proyecto?: Proyecto; visibilidad?: Visibilidad } {
  const item =
    entidad === "tarea" ? getTarea(id) : entidad === "issue" ? getIssueSinControl(id) : getEvento(id);
  return { proyecto: item && getProyectoSinControl(item.proyectoId), visibilidad: item?.visibilidad };
}

/** Tareas de un proyecto visibles para el usuario actual. */
export async function getTareasDeProyecto(proyectoId: string): Promise<Tarea[]> {
  return filtrarTareas(await getUsuarioActual(), { proyectoId });
}

// ---------- Administración: clientes, personas y proyectos ----------

export const modoDemo = () => MODO_DEMO;

/** Quién puede agregar gente a un cliente: admin, consultor que trabaja con ese cliente, o su directivo. */
export function puedeGestionarCliente(u: Persona, clienteId: string): boolean {
  if (u.rol === "admin") return true;
  if (u.rol === "directivo") return u.clienteId === clienteId;
  if (u.rol === "consultor") return db().proyectos.some((p) => p.clienteId === clienteId && puedeVerProyecto(u, p));
  return false;
}

/** Crear proyectos: admin en cualquier cliente, consultor en los clientes con los que trabaja, directivo en el suyo. */
export function puedeCrearProyecto(u: Persona, clienteId: string): boolean {
  return puedeGestionarCliente(u, clienteId);
}

/** Ojo: con Supabase solo ve las personas visibles para el usuario; el alta igual lo controla la base (email único). */
export function emailEnUso(email: string): boolean {
  return db().personas.some((p) => p.email.toLowerCase() === email.toLowerCase());
}


/** Persona como opción de un selector, con su puesto o rol como detalle. */
export function opcionPersona(p: Persona): { id: string; nombre: string; detalle: string } {
  return {
    id: p.id,
    nombre: p.nombre,
    detalle: esBiorg(p) ? `BIORG · ${p.puesto ?? ROL_LABEL[p.rol]}` : (p.puesto ?? ROL_LABEL[p.rol]),
  };
}

/** Proyectos de cuyo equipo forma parte una persona. */
export function getProyectosDePersona(personaId: string): Proyecto[] {
  return db().proyectos.filter((p) => p.participanteIds.includes(personaId));
}

// ---------- Calendario ----------

export type ItemCalendario = {
  id: string;
  fecha: string;
  clase: "evento" | "tarea" | "objetivo" | "ausencia";
  titulo: string;
  detalle: string;
  href: string;
  proyecto: string;
  hecho: boolean;
  vencido: boolean;
  visibilidad: Visibilidad;
};

const fechaCorta = (iso: string) => iso.split("-").reverse().join("/");

function diaSiguiente(dia: string): string {
  const d = new Date(dia + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Reuniones, vencimientos de tareas y de objetivos, y ausencias, entre dos fechas (inclusive), visibles para el usuario. */
export function getItemsCalendario(
  u: Persona,
  desde: string,
  hasta: string,
  filtro: { proyectoId?: string; soloMios?: boolean } = {},
): ItemCalendario[] {
  const hoy = new Date().toISOString().slice(0, 10);
  const enRango = (f: string) => f >= desde && f <= hasta;
  const proyectos = db().proyectos.filter((p) => puedeVerProyecto(u, p) && (!filtro.proyectoId || p.id === filtro.proyectoId));
  const ids = new Set(proyectos.map((p) => p.id));
  const nombreProyecto = (id: string) => proyectos.find((p) => p.id === id)?.nombre ?? "";
  const items: ItemCalendario[] = [];

  for (const e of db().eventos) {
    if (!ids.has(e.proyectoId) || !enRango(e.fecha) || !puedeVerVisibilidad(u, e.visibilidad)) continue;
    if (filtro.soloMios && !e.participanteIds.includes(u.id)) continue;
    items.push({
      id: e.id,
      fecha: e.fecha,
      clase: "evento",
      titulo: e.titulo,
      detalle: e.participanteIds.map(nombreDe).join(", "),
      href: `/proyectos/${e.proyectoId}?tab=linea`,
      proyecto: nombreProyecto(e.proyectoId),
      hecho: e.fecha < hoy,
      vencido: false,
      visibilidad: e.visibilidad,
    });
  }
  for (const t of db().tareas) {
    if (!ids.has(t.proyectoId) || !enRango(t.fechaLimite) || !puedeVerVisibilidad(u, t.visibilidad)) continue;
    if (filtro.soloMios && t.responsableId !== u.id) continue;
    items.push({
      id: t.id,
      fecha: t.fechaLimite,
      clase: "tarea",
      titulo: t.titulo,
      detalle: nombreDe(t.responsableId),
      href: t.issueId ? `/issues/${t.issueId}` : `/proyectos/${t.proyectoId}`,
      proyecto: nombreProyecto(t.proyectoId),
      hecho: t.estado === "hecha",
      vencido: t.estado !== "hecha" && t.fechaLimite < hoy,
      visibilidad: t.visibilidad,
    });
  }
  for (const o of db().objetivos) {
    if (!ids.has(o.proyectoId) || !enRango(o.fechaLimite)) continue;
    if (filtro.soloMios && o.responsableId !== u.id) continue;
    const tareasObj = db().tareas.filter((t) => t.objetivoId === o.id);
    const completo = tareasObj.length > 0 && tareasObj.every((t) => t.estado === "hecha");
    items.push({
      id: o.id,
      fecha: o.fechaLimite,
      clase: "objetivo",
      titulo: o.titulo,
      detalle: nombreDe(o.responsableId),
      href: `/proyectos/${o.proyectoId}`,
      proyecto: nombreProyecto(o.proyectoId),
      hecho: completo,
      vencido: !completo && o.fechaLimite < hoy,
      visibilidad: "compartido",
    });
  }
  // Ausencias: de la gente del equipo de los proyectos filtrados (o solo las propias, con "solo lo mío").
  const equipoVisible = new Set(proyectos.flatMap((p) => p.participanteIds));
  equipoVisible.add(u.id);
  for (const a of db().ausencias) {
    if (a.hasta < desde || a.desde > hasta || !verDatoPersona(u, a)) continue;
    if (filtro.soloMios ? a.personaId !== u.id : !equipoVisible.has(a.personaId)) continue;
    const nombre = nombreDe(a.personaId);
    const fin = a.hasta < hasta ? a.hasta : hasta;
    for (let dia = a.desde > desde ? a.desde : desde; dia <= fin; dia = diaSiguiente(dia)) {
      items.push({
        id: a.id,
        fecha: dia,
        clase: "ausencia",
        titulo: `${nombre}: ${a.motivo || "no disponible"}`,
        detalle: `Del ${fechaCorta(a.desde)} al ${fechaCorta(a.hasta)}`,
        href: `/personas/${a.personaId}`,
        proyecto: "Ausencia",
        hecho: false,
        vencido: false,
        visibilidad: a.visibilidad,
      });
    }
  }
  const orden = { ausencia: -1, evento: 0, objetivo: 1, tarea: 2 };
  return items.sort((a, b) => a.fecha.localeCompare(b.fecha) || orden[a.clase] - orden[b.clase]);
}

export function getArchivo(id: string): Archivo | undefined {
  return db().archivos.find((a) => a.id === id);
}

export function getComentario(id: string): Comentario | undefined {
  return db().comentarios.find((c) => c.id === id);
}

// ---------- Fichas de las personas ----------
// Misma regla que la base de datos (privado.puede_ver_persona):
//   yo mismo; el admin ve a todos; la gente de mi organización; el equipo BIORG ve a todo BIORG;
//   quien ve algún proyecto de un cliente ve a la gente de ese cliente; y quien comparte proyecto conmigo.

export function puedeVerPersona(u: Persona, p: Persona): boolean {
  if (p.id === u.id || u.rol === "admin") return true;
  if (p.clienteId && p.clienteId === u.clienteId) return true;
  if (!p.clienteId && esBiorg(u)) return true;
  return db().proyectos.some(
    (x) => puedeVerProyecto(u, x) && ((p.clienteId && x.clienteId === p.clienteId) || x.participanteIds.includes(p.id)),
  );
}

/** Persona por id, solo si el usuario actual la puede ver. */
export async function getPersonaVisible(id: string): Promise<Persona | undefined> {
  const u = await getUsuarioActual();
  const p = getPersona(id);
  return p && puedeVerPersona(u, p) ? p : undefined;
}

/** Datos de la ficha: los ve la propia persona; el resto, si la puede ver y (si es interno) si es de BIORG. */
function verDatoPersona(u: Persona, d: { personaId: string; visibilidad: Visibilidad; tipo?: DatoPersona["tipo"] }): boolean {
  if (d.personaId === u.id) return true;
  // Las direcciones de los calendarios conectados solo las ve su dueño.
  if (d.tipo === "calendario") return false;
  const p = getPersona(d.personaId);
  return !!p && puedeVerPersona(u, p) && puedeVerVisibilidad(u, d.visibilidad);
}

export function getDatosPersona(u: Persona, personaId: string): DatoPersona[] {
  return db().datosPersona.filter((d) => d.personaId === personaId && verDatoPersona(u, d));
}

export function getDatoPersona(id: string): DatoPersona | undefined {
  return db().datosPersona.find((d) => d.id === id);
}

/** Enlace para reservar una reunión con la persona (el primero que cargó y el usuario puede ver). */
export function agendaDe(u: Persona, personaId: string): string | undefined {
  return getDatosPersona(u, personaId).find((d) => d.tipo === "agenda")?.valor;
}

/** Las notas internas solo las ve el equipo BIORG, y nunca las notas sobre uno mismo. */
export function puedeVerNotas(u: Persona, p: Persona): boolean {
  return esBiorg(u) && p.id !== u.id && puedeVerPersona(u, p);
}

export function getNotasPersona(u: Persona, personaId: string): NotaPersona[] {
  const p = getPersona(personaId);
  if (!p || !puedeVerNotas(u, p)) return [];
  return db().notasPersona.filter((n) => n.personaId === personaId).sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export function getNotaPersona(id: string): NotaPersona | undefined {
  return db().notasPersona.find((n) => n.id === id);
}

/** Ausencias de una persona que el usuario puede ver, de la más próxima a la más lejana (sin las ya terminadas). */
export function getAusencias(u: Persona, personaId: string, incluirPasadas = false): Ausencia[] {
  const hoy = new Date().toISOString().slice(0, 10);
  return db().ausencias
    .filter((a) => a.personaId === personaId && verDatoPersona(u, a) && (incluirPasadas || a.hasta >= hoy))
    .sort((a, b) => a.desde.localeCompare(b.desde));
}

export function getAusencia(id: string): Ausencia | undefined {
  return db().ausencias.find((a) => a.id === id);
}

/** Si la persona está ausente hoy o lo va a estar en los próximos días, esa ausencia. */
export function ausenciaCercana(u: Persona, personaId: string, dias = 14): Ausencia | undefined {
  const limite = new Date(Date.now() + dias * 86400000).toISOString().slice(0, 10);
  return getAusencias(u, personaId).find((a) => a.desde <= limite);
}

export type CargaDeTrabajo = {
  pendientes: number;
  enCurso: number;
  vencidas: number;
  hechas: number;
  /** Tareas abiertas, de la más urgente a la menos. */
  abiertas: Tarea[];
};

/** Tareas de una persona que el usuario puede ver, para medir su carga de trabajo. */
export function cargaDeTrabajo(u: Persona, personaId: string): CargaDeTrabajo {
  const hoy = new Date().toISOString().slice(0, 10);
  const suyas = db().tareas.filter((t) => t.responsableId === personaId && verItem(u, t));
  const abiertas = suyas.filter((t) => t.estado !== "hecha").sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite));
  return {
    pendientes: suyas.filter((t) => t.estado === "pendiente").length,
    enCurso: suyas.filter((t) => t.estado === "en_curso").length,
    vencidas: abiertas.filter((t) => t.fechaLimite < hoy).length,
    hechas: suyas.length - abiertas.length,
    abiertas,
  };
}

export type ItemActividad = {
  id: string;
  fecha: string;
  tipo: "reunion" | "documento" | "comentario";
  texto: string;
  proyecto: string;
  href: string;
  visibilidad: Visibilidad;
};

/** Lo último que hizo una persona en los proyectos que el usuario puede ver. */
export function getActividad(u: Persona, personaId: string, limite = 10): ItemActividad[] {
  const hoy = new Date().toISOString().slice(0, 10);
  const nombreProyecto = (id: string) => getProyectoSinControl(id)?.nombre ?? "";
  const items: ItemActividad[] = [];
  for (const e of db().eventos) {
    if (!e.participanteIds.includes(personaId) || e.fecha > hoy || !verItem(u, e)) continue;
    items.push({ id: e.id, fecha: e.fecha, tipo: "reunion", texto: `Participó en “${e.titulo}”`, proyecto: nombreProyecto(e.proyectoId), href: `/proyectos/${e.proyectoId}?tab=linea`, visibilidad: e.visibilidad });
  }
  for (const a of db().archivos) {
    if (a.subidoPorId !== personaId || !verItem(u, a)) continue;
    items.push({ id: a.id, fecha: a.fecha, tipo: "documento", texto: `Agregó “${a.nombre}”`, proyecto: nombreProyecto(a.proyectoId), href: `/proyectos/${a.proyectoId}?tab=documentos`, visibilidad: a.visibilidad });
  }
  for (const c of db().comentarios) {
    if (c.autorId !== personaId || !puedeVerVisibilidad(u, c.visibilidad)) continue;
    const { proyecto, visibilidad } = proyectoDeEntidad(c.entidad, c.entidadId);
    if (!proyecto || !visibilidad || !puedeVerProyecto(u, proyecto) || !puedeVerVisibilidad(u, visibilidad)) continue;
    const href = c.entidad === "issue" ? `/issues/${c.entidadId}` : `/proyectos/${proyecto.id}${c.entidad === "evento" ? "?tab=linea" : ""}`;
    const texto = c.texto.length > 90 ? `${c.texto.slice(0, 90)}…` : c.texto;
    items.push({ id: c.id, fecha: c.fecha.slice(0, 10), tipo: "comentario", texto: `Comentó: “${texto}”`, proyecto: proyecto.nombre, href, visibilidad: c.visibilidad });
  }
  return items.sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, limite);
}
