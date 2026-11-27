"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  COOKIE_USUARIO_DEMO,
  actualizarEstadoTarea,
  crearObjetivo,
  crearTarea,
  getObjetivo,
  getPersona,
  getProyectoSinControl,
  getTarea,
  getUsuarioActual,
  puedeEditarProyecto,
  puedeVerProyecto,
} from "@/lib/datos";
import type { EstadoTarea } from "@/lib/types";

const ESTADOS: EstadoTarea[] = ["pendiente", "en_curso", "hecha"];
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Solo para la demo: cambia el usuario con el que se ve la aplicación. */
export async function cambiarUsuarioDemo(personaId: string) {
  if (!getPersona(personaId)) return;
  (await cookies()).set(COOKIE_USUARIO_DEMO, personaId, { path: "/", sameSite: "lax" });
  revalidatePath("/", "layout");
}

export async function cambiarEstadoTarea(tareaId: string, estado: EstadoTarea) {
  if (!ESTADOS.includes(estado)) return { error: "Estado inválido" };
  const u = await getUsuarioActual();
  const tarea = getTarea(tareaId);
  const objetivo = tarea && getObjetivo(tarea.objetivoId);
  const proyecto = objetivo && getProyectoSinControl(objetivo.proyectoId);
  if (!tarea || !proyecto || !puedeVerProyecto(u, proyecto)) return { error: "Tarea no encontrada" };
  // El integrante solo puede mover sus propias tareas.
  if (!puedeEditarProyecto(u, proyecto) && tarea.responsableId !== u.id) {
    return { error: "Solo podés actualizar tus propias tareas" };
  }
  actualizarEstadoTarea(tareaId, estado);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function nuevaTarea(formData: FormData) {
  const objetivoId = String(formData.get("objetivoId") ?? "");
  const titulo = String(formData.get("titulo") ?? "").trim();
  const responsableId = String(formData.get("responsableId") ?? "");
  const fechaLimite = String(formData.get("fechaLimite") ?? "");

  const u = await getUsuarioActual();
  const objetivo = getObjetivo(objetivoId);
  const proyecto = objetivo && getProyectoSinControl(objetivo.proyectoId);
  if (!proyecto || !puedeEditarProyecto(u, proyecto)) return { error: "No tenés permiso para agregar tareas" };
  if (!titulo) return { error: "Escribí un título" };
  if (!getPersona(responsableId)) return { error: "Elegí un responsable" };
  if (!FECHA.test(fechaLimite)) return { error: "Elegí una fecha límite" };

  crearTarea({ objetivoId, titulo, responsableId, fechaLimite });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function nuevoObjetivo(formData: FormData) {
  const proyectoId = String(formData.get("proyectoId") ?? "");
  const titulo = String(formData.get("titulo") ?? "").trim();
  const descripcion = String(formData.get("descripcion") ?? "").trim();
  const responsableId = String(formData.get("responsableId") ?? "");
  const fechaLimite = String(formData.get("fechaLimite") ?? "");

  const u = await getUsuarioActual();
  const proyecto = getProyectoSinControl(proyectoId);
  if (!proyecto || !puedeEditarProyecto(u, proyecto)) return { error: "No tenés permiso para agregar objetivos" };
  if (!titulo) return { error: "Escribí un título" };
  if (!getPersona(responsableId)) return { error: "Elegí un responsable" };
  if (!FECHA.test(fechaLimite)) return { error: "Elegí una fecha límite" };

  crearObjetivo({ proyectoId, titulo, descripcion, responsableId, fechaLimite });
  revalidatePath("/", "layout");
  return { ok: true };
}
