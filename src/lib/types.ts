// Modelo de datos de la plataforma.
// Refleja las tablas definidas en supabase/migrations/0001_esquema_inicial.sql.

export type Rol = "admin" | "consultor" | "directivo" | "integrante";

export const ROL_LABEL: Record<Rol, string> = {
  admin: "Administrador",
  consultor: "Consultor",
  directivo: "Directivo",
  integrante: "Integrante",
};

export type Persona = {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  /** Cliente al que pertenece. Vacío para el equipo de BIORG. */
  clienteId: string | null;
  puesto?: string;
};

export type Cliente = {
  id: string;
  nombre: string;
  rubro: string;
  /** Consultores de BIORG asignados a este cliente. */
  consultorIds: string[];
};

export type EstadoProyecto = "planificado" | "en_curso" | "pausado" | "finalizado";

export const ESTADO_PROYECTO_LABEL: Record<EstadoProyecto, string> = {
  planificado: "Planificado",
  en_curso: "En curso",
  pausado: "Pausado",
  finalizado: "Finalizado",
};

export type Proyecto = {
  id: string;
  clienteId: string;
  nombre: string;
  descripcion: string;
  estado: EstadoProyecto;
  fechaInicio: string;
  fechaFin: string;
  responsableId: string;
  /** Personas que participan y pueden ver el proyecto. */
  participanteIds: string[];
};

export type Objetivo = {
  id: string;
  proyectoId: string;
  titulo: string;
  descripcion: string;
  responsableId: string;
  fechaLimite: string;
};

export type EstadoTarea = "pendiente" | "en_curso" | "hecha";

export const ESTADO_TAREA_LABEL: Record<EstadoTarea, string> = {
  pendiente: "Pendiente",
  en_curso: "En curso",
  hecha: "Hecha",
};

export type Tarea = {
  id: string;
  objetivoId: string;
  titulo: string;
  responsableId: string;
  fechaLimite: string;
  estado: EstadoTarea;
};

export type Archivo = {
  id: string;
  nombre: string;
  tipo: "pdf" | "word" | "excel" | "html" | "otro";
  tamanoKb: number;
  subidoPorId: string;
  fecha: string;
};

/** Documento general del proyecto (propuesta, relevamiento, etc.). */
export type Documento = Archivo & { proyectoId: string };

/** Entregable vinculado a un objetivo. */
export type Entregable = Archivo & { objetivoId: string };
