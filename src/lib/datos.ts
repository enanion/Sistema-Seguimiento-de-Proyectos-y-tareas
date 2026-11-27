import "server-only";

// Capa de acceso a datos.
// Hoy lee y escribe los datos de ejemplo en memoria (se pierden al reiniciar el servidor).
// Cuando se conecte Supabase, solo cambia el interior de estas funciones: las pantallas no se tocan.
// Las reglas de visibilidad de acá son las mismas que aplica la base de datos (RLS).

import { cookies } from "next/headers";
import * as db from "./datos-ejemplo";
import {
  ROL_LABEL,
  esBiorg,
  type Archivo,
  type Cliente,
  type Comentario,
  type EstadoTarea,
  type Evento,
  type Issue,
  type Objetivo,
  type Persona,
  type Proyecto,
  type Tarea,
  type TipoEntidad,
  type Visibilidad,
} from "./types";

export const COOKIE_USUARIO_DEMO = "demo_usuario";

// ---------- Usuario actual ----------

export async function getUsuarioActual(): Promise<Persona> {
  const id = (await cookies()).get(COOKIE_USUARIO_DEMO)?.value;
  return db.personas.find((p) => p.id === id) ?? db.personas.find((p) => p.id === "p-cons1")!;
}

export function getPersonas(): Persona[] {
  return db.personas;
}

export function getPersona(id: string): Persona | undefined {
  return db.personas.find((p) => p.id === id);
}

export const nombreDe = (id: string) => getPersona(id)?.nombre ?? "—";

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
  return db.proyectos.filter((p) => puedeVerProyecto(u, p) && (!clienteId || p.clienteId === clienteId));
}

export async function getClientesVisibles(): Promise<Cliente[]> {
  const ids = new Set((await getProyectosVisibles()).map((p) => p.clienteId));
  const u = await getUsuarioActual();
  if (u.clienteId) ids.add(u.clienteId);
  return db.clientes.filter((c) => u.rol === "admin" || ids.has(c.id));
}

export async function getCliente(id: string): Promise<Cliente | undefined> {
  return (await getClientesVisibles()).find((c) => c.id === id);
}

export function getClienteSinControl(id: string): Cliente | undefined {
  return db.clientes.find((c) => c.id === id);
}

export async function getProyecto(id: string): Promise<Proyecto | undefined> {
  const u = await getUsuarioActual();
  const p = db.proyectos.find((p) => p.id === id);
  return p && puedeVerProyecto(u, p) ? p : undefined;
}

export function getProyectoSinControl(id: string): Proyecto | undefined {
  return db.proyectos.find((p) => p.id === id);
}

/** Personas que pueden ser responsables o participantes en un proyecto: su equipo. */
export function getEquipo(p: Proyecto): Persona[] {
  return p.participanteIds.map(getPersona).filter((x) => x !== undefined);
}

// ---------- Objetivos y tareas ----------

export function getObjetivos(proyectoId: string): Objetivo[] {
  return db.objetivos
    .filter((o) => o.proyectoId === proyectoId)
    .sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio));
}

export function getObjetivo(id: string): Objetivo | undefined {
  return db.objetivos.find((o) => o.id === id);
}

/** Tareas visibles para el usuario, filtradas por un campo de origen. */
export function filtrarTareas(u: Persona, filtro: Partial<Pick<Tarea, "proyectoId" | "objetivoId" | "issueId" | "eventoId">>): Tarea[] {
  return db.tareas.filter(
    (t) =>
      verItem(u, t) &&
      Object.entries(filtro).every(([k, v]) => t[k as keyof Tarea] === v),
  );
}

export function getTarea(id: string): Tarea | undefined {
  return db.tareas.find((t) => t.id === id);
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
        ? `${db.eventos.find((e) => e.id === t.eventoId)?.titulo}`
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
  return db.tareas.filter((t) => t.responsableId === u.id && verItem(u, t)).map(conContexto);
}

export async function getTareasVisibles(): Promise<TareaConContexto[]> {
  const u = await getUsuarioActual();
  return db.tareas.filter((t) => verItem(u, t)).map(conContexto);
}

// ---------- Línea de tiempo ----------

export function getEventos(u: Persona, proyectoId: string): Evento[] {
  return db.eventos
    .filter((e) => e.proyectoId === proyectoId && verItem(u, e))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

// ---------- Issues ----------

export function getIssues(u: Persona, proyectoId?: string): Issue[] {
  return db.issues
    .filter((i) => (!proyectoId || i.proyectoId === proyectoId) && verItem(u, i))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export function getIssueSinControl(id: string): Issue | undefined {
  return db.issues.find((i) => i.id === id);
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
  return db.archivos
    .filter((a) => verItem(u, a) && Object.entries(filtro).every(([k, v]) => a[k as keyof Archivo] === v))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

// ---------- Comentarios ----------

export function getComentarios(u: Persona, entidad: TipoEntidad, entidadId: string): Comentario[] {
  return db.comentarios
    .filter((c) => c.entidad === entidad && c.entidadId === entidadId && puedeVerVisibilidad(u, c.visibilidad))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Proyecto al que pertenece una tarea, issue o evento. */
export function proyectoDeEntidad(entidad: TipoEntidad, id: string): { proyecto?: Proyecto; visibilidad?: Visibilidad } {
  const item =
    entidad === "tarea" ? getTarea(id) : entidad === "issue" ? getIssueSinControl(id) : db.eventos.find((e) => e.id === id);
  return { proyecto: item && getProyectoSinControl(item.proyectoId), visibilidad: item?.visibilidad };
}

// ---------- Escritura (en memoria por ahora) ----------

const nuevoId = (prefijo: string) => `${prefijo}-${crypto.randomUUID().slice(0, 8)}`;

export const escribir = {
  tarea(datos: Omit<Tarea, "id" | "estado">): Tarea {
    const t: Tarea = { ...datos, id: nuevoId("t"), estado: "pendiente" };
    db.tareas.push(t);
    return t;
  },
  estadoTarea(id: string, estado: EstadoTarea) {
    const t = getTarea(id);
    if (t) t.estado = estado;
  },
  objetivo(datos: Omit<Objetivo, "id">): Objetivo {
    const o: Objetivo = { ...datos, id: nuevoId("o") };
    db.objetivos.push(o);
    return o;
  },
  evento(datos: Omit<Evento, "id">): Evento {
    const e: Evento = { ...datos, id: nuevoId("ev") };
    db.eventos.push(e);
    return e;
  },
  issue(datos: Omit<Issue, "id">): Issue {
    const i: Issue = { ...datos, id: nuevoId("i") };
    db.issues.push(i);
    return i;
  },
  actualizarIssue(id: string, cambios: Partial<Pick<Issue, "definicion" | "porques" | "causaRaiz" | "estado">>) {
    const i = getIssueSinControl(id);
    if (i) Object.assign(i, cambios);
  },
  archivo(datos: Omit<Archivo, "id">): Archivo {
    const a: Archivo = { ...datos, id: nuevoId("a") };
    db.archivos.push(a);
    return a;
  },
  comentario(datos: Omit<Comentario, "id">): Comentario {
    const c: Comentario = { ...datos, id: nuevoId("cm") };
    db.comentarios.push(c);
    return c;
  },
  cliente(datos: Omit<Cliente, "id">): Cliente {
    const c: Cliente = { ...datos, id: nuevoId("c") };
    db.clientes.push(c);
    return c;
  },
  persona(datos: Omit<Persona, "id">): Persona {
    const p: Persona = { ...datos, id: nuevoId("p") };
    db.personas.push(p);
    return p;
  },
  proyecto(datos: Omit<Proyecto, "id">): Proyecto {
    const p: Proyecto = { ...datos, id: nuevoId("pr") };
    db.proyectos.push(p);
    return p;
  },
  actualizarProyecto(id: string, cambios: Partial<Omit<Proyecto, "id" | "clienteId">>) {
    const p = getProyectoSinControl(id);
    if (p) Object.assign(p, cambios);
  },
};

/** Tareas de un proyecto visibles para el usuario actual. */
export async function getTareasDeProyecto(proyectoId: string): Promise<Tarea[]> {
  return filtrarTareas(await getUsuarioActual(), { proyectoId });
}

// ---------- Administración: clientes, personas y proyectos ----------

/** Quién puede agregar gente a un cliente: admin, consultor que trabaja con ese cliente, o su directivo. */
export function puedeGestionarCliente(u: Persona, clienteId: string): boolean {
  if (u.rol === "admin") return true;
  if (u.rol === "directivo") return u.clienteId === clienteId;
  if (u.rol === "consultor") return db.proyectos.some((p) => p.clienteId === clienteId && puedeVerProyecto(u, p));
  return false;
}

/** Crear proyectos: admin en cualquier cliente, consultor en los clientes con los que trabaja, directivo en el suyo. */
export function puedeCrearProyecto(u: Persona, clienteId: string): boolean {
  return puedeGestionarCliente(u, clienteId);
}

export function emailEnUso(email: string): boolean {
  return db.personas.some((p) => p.email.toLowerCase() === email.toLowerCase());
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
  return db.proyectos.filter((p) => p.participanteIds.includes(personaId));
}
