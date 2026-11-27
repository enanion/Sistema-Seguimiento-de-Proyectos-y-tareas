import type { DefinicionProblema } from "./types";
import type { EstadoTarea, Tarea } from "./types";

const fmtFecha = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmtCorta = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "UTC" });

export function fecha(iso: string, corta = false): string {
  return (corta ? fmtCorta : fmtFecha).format(new Date(iso + "T00:00:00Z"));
}

export function hoyISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function estaVencida(t: Pick<Tarea, "fechaLimite" | "estado">): boolean {
  return t.estado !== "hecha" && t.fechaLimite < hoyISO();
}

/** Porcentaje de tareas hechas (0–100). */
export function progreso(tareas: Pick<Tarea, "estado">[]): number {
  if (tareas.length === 0) return 0;
  return Math.round((tareas.filter((t) => t.estado === "hecha").length / tareas.length) * 100);
}

export function contarPorEstado(tareas: Pick<Tarea, "estado">[]): Record<EstadoTarea, number> {
  const r: Record<EstadoTarea, number> = { pendiente: 0, en_curso: 0, hecha: 0 };
  for (const t of tareas) r[t.estado]++;
  return r;
}

export function iniciales(nombre: string): string {
  return nombre.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}

export function tamano(kb: number): string {
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
}

const fmtHora = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" });

export function fechaHora(iso: string): string {
  return fmtHora.format(new Date(iso));
}

// ---------- Issues ----------


/** Campos de la definición del problema que todavía están vacíos. */
export function camposFaltantes(d: DefinicionProblema): (keyof DefinicionProblema)[] {
  return (Object.keys(d) as (keyof DefinicionProblema)[]).filter((k) => !String(d[k]).trim());
}

/**
 * Chequeos para saber si el problema está bien definido antes de analizar causas.
 * Devuelve la lista de avisos; vacía si está todo bien.
 */
export function avisosDefinicion(d: DefinicionProblema, cantidadEvidencias: number): string[] {
  const avisos: string[] = [];
  const faltan = camposFaltantes(d).length;
  if (faltan > 0) avisos.push(`Faltan completar ${faltan} ${faltan === 1 ? "dato" : "datos"} de la definición.`);
  if (cantidadEvidencias === 0) avisos.push("No hay evidencia cargada (fotos, registros, planillas, reclamos).");
  if (d.origen === "comentario") avisos.push("El problema surge de un comentario: verificalo con una medición u observación.");
  return avisos;
}
