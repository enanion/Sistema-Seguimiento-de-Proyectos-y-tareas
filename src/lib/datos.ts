import "server-only";

// Capa de acceso a datos.
// Hoy lee y escribe los datos de ejemplo en memoria (se pierden al reiniciar el servidor).
// Cuando se conecte Supabase, solo cambia el interior de estas funciones: las pantallas no se tocan.
// Las reglas de visibilidad de acá son las mismas que aplicará la base de datos (RLS).

import { cookies } from "next/headers";
import * as db from "./datos-ejemplo";
import type {
  Cliente,
  EstadoTarea,
  Objetivo,
  Persona,
  Proyecto,
  Tarea,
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

// ---------- Reglas de visibilidad ----------

export function puedeVerCliente(u: Persona, c: Cliente): boolean {
  switch (u.rol) {
    case "admin":
      return true;
    case "consultor":
      return c.consultorIds.includes(u.id);
    case "directivo":
      return u.clienteId === c.id;
    case "integrante":
      return u.clienteId === c.id;
  }
}

export function puedeVerProyecto(u: Persona, p: Proyecto): boolean {
  const cliente = db.clientes.find((c) => c.id === p.clienteId);
  if (!cliente || !puedeVerCliente(u, cliente)) return false;
  if (u.rol === "integrante") return p.participanteIds.includes(u.id);
  return true;
}

/** Admin, consultor asignado y directivo pueden crear y editar. El integrante solo actualiza sus tareas. */
export function puedeEditarProyecto(u: Persona, p: Proyecto): boolean {
  return puedeVerProyecto(u, p) && u.rol !== "integrante";
}

// ---------- Consultas ----------

export async function getClientesVisibles(): Promise<Cliente[]> {
  const u = await getUsuarioActual();
  return db.clientes.filter((c) => puedeVerCliente(u, c));
}

export async function getCliente(id: string): Promise<Cliente | undefined> {
  const u = await getUsuarioActual();
  const c = db.clientes.find((c) => c.id === id);
  return c && puedeVerCliente(u, c) ? c : undefined;
}

export function getClienteSinControl(id: string): Cliente | undefined {
  return db.clientes.find((c) => c.id === id);
}

export async function getProyectosVisibles(clienteId?: string): Promise<Proyecto[]> {
  const u = await getUsuarioActual();
  return db.proyectos.filter(
    (p) => puedeVerProyecto(u, p) && (!clienteId || p.clienteId === clienteId),
  );
}

export async function getProyecto(id: string): Promise<Proyecto | undefined> {
  const u = await getUsuarioActual();
  const p = db.proyectos.find((p) => p.id === id);
  return p && puedeVerProyecto(u, p) ? p : undefined;
}

export function getObjetivos(proyectoId: string): Objetivo[] {
  return db.objetivos.filter((o) => o.proyectoId === proyectoId);
}

export function getTareasDeObjetivo(objetivoId: string): Tarea[] {
  return db.tareas.filter((t) => t.objetivoId === objetivoId);
}

export function getTareasDeProyecto(proyectoId: string): Tarea[] {
  const ids = new Set(getObjetivos(proyectoId).map((o) => o.id));
  return db.tareas.filter((t) => ids.has(t.objetivoId));
}

export function getDocumentos(proyectoId: string) {
  return db.documentos.filter((d) => d.proyectoId === proyectoId);
}

export function getEntregables(objetivoId: string) {
  return db.entregables.filter((e) => e.objetivoId === objetivoId);
}

/** Personas que pueden ser responsables en un proyecto: equipo BIORG asignado + gente del cliente. */
export function getPersonasAsignables(p: Proyecto): Persona[] {
  const cliente = db.clientes.find((c) => c.id === p.clienteId);
  return db.personas.filter(
    (x) => x.clienteId === p.clienteId || cliente?.consultorIds.includes(x.id) || x.rol === "admin",
  );
}

export type TareaConContexto = Tarea & {
  objetivo: string;
  proyecto: string;
  proyectoId: string;
  cliente: string;
  responsable: string;
};

function conContexto(t: Tarea): TareaConContexto {
  const o = db.objetivos.find((o) => o.id === t.objetivoId)!;
  const p = db.proyectos.find((p) => p.id === o.proyectoId)!;
  const c = db.clientes.find((c) => c.id === p.clienteId)!;
  return {
    ...t,
    objetivo: o.titulo,
    proyecto: p.nombre,
    proyectoId: p.id,
    cliente: c.nombre,
    responsable: getPersona(t.responsableId)?.nombre ?? "—",
  };
}

/** Tareas asignadas al usuario actual. */
export async function getMisTareas(): Promise<TareaConContexto[]> {
  const u = await getUsuarioActual();
  return db.tareas.filter((t) => t.responsableId === u.id).map(conContexto);
}

/** Todas las tareas que el usuario actual puede ver. */
export async function getTareasVisibles(): Promise<TareaConContexto[]> {
  const visibles = new Set((await getProyectosVisibles()).map((p) => p.id));
  return db.tareas
    .map(conContexto)
    .filter((t) => visibles.has(t.proyectoId));
}

// ---------- Escritura (en memoria por ahora) ----------

export function crearTarea(datos: Omit<Tarea, "id" | "estado">): Tarea {
  const tarea: Tarea = { ...datos, id: `t-${crypto.randomUUID()}`, estado: "pendiente" };
  db.tareas.push(tarea);
  return tarea;
}

export function actualizarEstadoTarea(id: string, estado: EstadoTarea) {
  const t = db.tareas.find((t) => t.id === id);
  if (t) t.estado = estado;
}

export function crearObjetivo(datos: Omit<Objetivo, "id">): Objetivo {
  const objetivo: Objetivo = { ...datos, id: `o-${crypto.randomUUID()}` };
  db.objetivos.push(objetivo);
  return objetivo;
}

export function getTarea(id: string): Tarea | undefined {
  return db.tareas.find((t) => t.id === id);
}

export function getObjetivo(id: string): Objetivo | undefined {
  return db.objetivos.find((o) => o.id === id);
}

export function getProyectoSinControl(id: string): Proyecto | undefined {
  return db.proyectos.find((p) => p.id === id);
}
