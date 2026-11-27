"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  COOKIE_USUARIO_DEMO,
  emailEnUso,
  escribir,
  getClienteSinControl,
  getIssueSinControl,
  getObjetivo,
  getPersona,
  getProyectoSinControl,
  getTarea,
  getUsuarioActual,
  proyectoDeEntidad,
  puedeCrearProyecto,
  puedeEditarIssue,
  puedeEditarProyecto,
  puedeGestionarCliente,
  puedeVerProyecto,
  puedeVerVisibilidad,
} from "@/lib/datos";
import {
  CATEGORIA_ARCHIVO_LABEL,
  ESTADO_ISSUE_LABEL,
  ESTADO_PROYECTO_LABEL,
  ORIGEN_PROBLEMA_LABEL,
  TIPO_EVENTO_LABEL,
  esBiorg,
  type Archivo,
  type CategoriaArchivo,
  type DefinicionProblema,
  type EstadoIssue,
  type EstadoProyecto,
  type EstadoTarea,
  type OrigenProblema,
  type Persona,
  type Proyecto,
  type Rol,
  type TipoEntidad,
  type TipoEvento,
  type Visibilidad,
} from "@/lib/types";

type Resultado = { ok?: true; error?: string };

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const texto = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const hoy = () => new Date().toISOString().slice(0, 10);
const listo = (): Resultado => {
  revalidatePath("/", "layout");
  return { ok: true };
};

/** La gente del cliente solo puede crear cosas compartidas. */
function visibilidadPara(u: Persona, valor: string): Visibilidad {
  return esBiorg(u) && valor === "interno" ? "interno" : "compartido";
}

function delEquipo(p: Proyecto, personaId: string) {
  return p.participanteIds.includes(personaId) && !!getPersona(personaId);
}

// ---------- Demo ----------

/** Solo para la demo: cambia el usuario con el que se ve la aplicación. */
export async function cambiarUsuarioDemo(personaId: string) {
  if (!getPersona(personaId)) return;
  (await cookies()).set(COOKIE_USUARIO_DEMO, personaId, { path: "/", sameSite: "lax" });
  revalidatePath("/", "layout");
}

// ---------- Tareas ----------

export async function cambiarEstadoTarea(tareaId: string, estado: EstadoTarea): Promise<Resultado> {
  if (!["pendiente", "en_curso", "hecha"].includes(estado)) return { error: "Estado inválido" };
  const u = await getUsuarioActual();
  const t = getTarea(tareaId);
  const p = t && getProyectoSinControl(t.proyectoId);
  if (!t || !p || !puedeVerProyecto(u, p) || !puedeVerVisibilidad(u, t.visibilidad)) return { error: "Tarea no encontrada" };
  if (!puedeEditarProyecto(u, p) && t.responsableId !== u.id) return { error: "Solo podés actualizar tus propias tareas" };
  escribir.estadoTarea(tareaId, estado);
  return listo();
}

export async function nuevaTarea(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const p = getProyectoSinControl(texto(fd, "proyectoId"));
  if (!p) return { error: "Proyecto no encontrado" };

  const objetivoId = texto(fd, "objetivoId") || undefined;
  const issueId = texto(fd, "issueId") || undefined;
  const eventoId = texto(fd, "eventoId") || undefined;
  const issue = issueId ? getIssueSinControl(issueId) : undefined;

  // Las tareas de un issue las puede crear su responsable; el resto, quien edita el proyecto.
  const permitido = issue ? puedeEditarIssue(u, issue) : puedeEditarProyecto(u, p);
  if (!permitido) return { error: "No tenés permiso para agregar tareas" };
  if (objetivoId && getObjetivo(objetivoId)?.proyectoId !== p.id) return { error: "Objetivo inválido" };
  if (issue && issue.proyectoId !== p.id) return { error: "Issue inválido" };

  const titulo = texto(fd, "titulo");
  const responsableId = texto(fd, "responsableId");
  const fechaLimite = texto(fd, "fechaLimite");
  if (!titulo) return { error: "Escribí qué hay que hacer" };
  if (!delEquipo(p, responsableId)) return { error: "Elegí un responsable del equipo" };
  if (!FECHA.test(fechaLimite)) return { error: "Elegí una fecha límite" };

  escribir.tarea({
    proyectoId: p.id,
    objetivoId,
    issueId,
    eventoId,
    titulo,
    responsableId,
    fechaLimite,
    visibilidad: visibilidadPara(u, texto(fd, "visibilidad")),
  });
  return listo();
}

// ---------- Objetivos ----------

export async function nuevoObjetivo(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const p = getProyectoSinControl(texto(fd, "proyectoId"));
  if (!p || !puedeEditarProyecto(u, p)) return { error: "No tenés permiso para agregar objetivos" };

  const titulo = texto(fd, "titulo");
  const responsableId = texto(fd, "responsableId");
  const fechaInicio = texto(fd, "fechaInicio");
  const fechaLimite = texto(fd, "fechaLimite");
  if (!titulo) return { error: "Escribí el objetivo" };
  if (!delEquipo(p, responsableId)) return { error: "Elegí un responsable del equipo" };
  if (!FECHA.test(fechaInicio) || !FECHA.test(fechaLimite)) return { error: "Elegí las fechas de inicio y límite" };
  if (fechaLimite < fechaInicio) return { error: "La fecha límite no puede ser anterior al inicio" };

  escribir.objetivo({ proyectoId: p.id, titulo, descripcion: texto(fd, "descripcion"), responsableId, fechaInicio, fechaLimite });
  return listo();
}

// ---------- Línea de tiempo ----------

export async function nuevoEvento(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const p = getProyectoSinControl(texto(fd, "proyectoId"));
  if (!p || !puedeEditarProyecto(u, p)) return { error: "No tenés permiso para registrar eventos" };

  const tipo = texto(fd, "tipo") as TipoEvento;
  const titulo = texto(fd, "titulo");
  const fecha = texto(fd, "fecha");
  const participanteIds = fd.getAll("participanteIds").map(String).filter((id) => delEquipo(p, id));
  if (!(tipo in TIPO_EVENTO_LABEL)) return { error: "Elegí el tipo" };
  if (!titulo) return { error: "Escribí un título" };
  if (!FECHA.test(fecha)) return { error: "Elegí la fecha" };

  escribir.evento({
    proyectoId: p.id,
    tipo,
    titulo,
    fecha,
    participanteIds,
    resumen: texto(fd, "resumen"),
    visibilidad: visibilidadPara(u, texto(fd, "visibilidad")),
  });
  return listo();
}

// ---------- Issues ----------

const DEFINICION_VACIA: DefinicionProblema = { esperado: "", real: "", donde: "", cuando: "", magnitud: "", origen: "" };

/** Cualquiera que vea el proyecto puede reportar un problema. */
export async function nuevoIssue(fd: FormData): Promise<Resultado & { id?: string }> {
  const u = await getUsuarioActual();
  const p = getProyectoSinControl(texto(fd, "proyectoId"));
  if (!p || !puedeVerProyecto(u, p)) return { error: "Proyecto no encontrado" };

  const titulo = texto(fd, "titulo");
  if (!titulo) return { error: "Escribí un título para el problema" };
  const tareaBloqueadaId = texto(fd, "tareaBloqueadaId") || undefined;
  const tarea = tareaBloqueadaId ? getTarea(tareaBloqueadaId) : undefined;
  if (tarea && tarea.proyectoId !== p.id) return { error: "Tarea inválida" };
  const objetivoId = texto(fd, "objetivoId") || tarea?.objetivoId;
  const responsableId = delEquipo(p, texto(fd, "responsableId")) ? texto(fd, "responsableId") : u.id;

  const issue = escribir.issue({
    proyectoId: p.id,
    titulo,
    estado: "abierto",
    responsableId,
    fecha: hoy(),
    visibilidad: visibilidadPara(u, texto(fd, "visibilidad")),
    objetivoId: objetivoId && getObjetivo(objetivoId)?.proyectoId === p.id ? objetivoId : undefined,
    tareaBloqueadaId,
    definicion: { ...DEFINICION_VACIA, real: texto(fd, "real") },
    porques: [],
    causaRaiz: "",
  });
  revalidatePath("/", "layout");
  return { ok: true, id: issue.id };
}

async function issueEditable(id: string) {
  const u = await getUsuarioActual();
  const i = getIssueSinControl(id);
  return i && puedeEditarIssue(u, i) ? i : undefined;
}

export async function guardarDefinicion(issueId: string, fd: FormData): Promise<Resultado> {
  const i = await issueEditable(issueId);
  if (!i) return { error: "No tenés permiso para editar este issue" };
  const origen = texto(fd, "origen");
  escribir.actualizarIssue(issueId, {
    definicion: {
      esperado: texto(fd, "esperado"),
      real: texto(fd, "real"),
      donde: texto(fd, "donde"),
      cuando: texto(fd, "cuando"),
      magnitud: texto(fd, "magnitud"),
      origen: origen in ORIGEN_PROBLEMA_LABEL ? (origen as OrigenProblema) : "",
    },
  });
  return listo();
}

export async function guardarAnalisis(issueId: string, fd: FormData): Promise<Resultado> {
  const i = await issueEditable(issueId);
  if (!i) return { error: "No tenés permiso para editar este issue" };
  const porques = fd.getAll("porque").map((v) => String(v).trim()).filter(Boolean).slice(0, 5);
  escribir.actualizarIssue(issueId, {
    porques,
    causaRaiz: texto(fd, "causaRaiz"),
    estado: i.estado === "abierto" && porques.length > 0 ? "en_analisis" : i.estado,
  });
  return listo();
}

export async function cambiarEstadoIssue(issueId: string, estado: EstadoIssue): Promise<Resultado> {
  const i = await issueEditable(issueId);
  if (!i) return { error: "No tenés permiso para editar este issue" };
  if (!(estado in ESTADO_ISSUE_LABEL)) return { error: "Estado inválido" };
  if (estado === "resuelto" && !i.causaRaiz.trim()) return { error: "Antes de resolverlo, definí la causa raíz" };
  escribir.actualizarIssue(issueId, { estado });
  return listo();
}

// ---------- Archivos ----------

function tipoArchivo(nombre: string): Archivo["tipo"] {
  const ext = nombre.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return "pdf";
  if (["doc", "docx", "odt"].includes(ext)) return "word";
  if (["xls", "xlsx", "csv", "ods"].includes(ext)) return "excel";
  if (["html", "htm"].includes(ext)) return "html";
  if (["jpg", "jpeg", "png", "gif", "webp", "heic"].includes(ext)) return "imagen";
  return "otro";
}

/**
 * Demo: registra el archivo (nombre, tamaño y clasificación) sin guardar su contenido.
 * Al conectar Supabase, el contenido se sube a Storage.
 */
export async function registrarArchivo(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const p = getProyectoSinControl(texto(fd, "proyectoId"));
  if (!p || !puedeVerProyecto(u, p)) return { error: "Proyecto no encontrado" };

  const nombre = texto(fd, "nombre").slice(0, 200);
  const tamanoBytes = Number(texto(fd, "tamanoBytes")) || 0;
  if (!nombre) return { error: "Elegí un archivo" };
  const categoria = texto(fd, "categoria") as CategoriaArchivo;
  if (!(categoria in CATEGORIA_ARCHIVO_LABEL)) return { error: "Elegí qué tipo de archivo es" };

  const issueId = texto(fd, "issueId") || undefined;
  const objetivoId = texto(fd, "objetivoId") || undefined;
  const eventoId = texto(fd, "eventoId") || undefined;
  if (issueId && getIssueSinControl(issueId)?.proyectoId !== p.id) return { error: "Issue inválido" };
  if (objetivoId && getObjetivo(objetivoId)?.proyectoId !== p.id) return { error: "Objetivo inválido" };

  escribir.archivo({
    proyectoId: p.id,
    nombre,
    tipo: tipoArchivo(nombre),
    tamanoKb: Math.max(1, Math.round(tamanoBytes / 1024)),
    subidoPorId: u.id,
    fecha: hoy(),
    categoria,
    visibilidad: visibilidadPara(u, texto(fd, "visibilidad")),
    estado: texto(fd, "estado") === "borrador" ? "borrador" : "final",
    issueId,
    objetivoId,
    eventoId,
  });
  return listo();
}

// ---------- Comentarios ----------

export async function nuevoComentario(entidad: TipoEntidad, entidadId: string, fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const { proyecto, visibilidad } = proyectoDeEntidad(entidad, entidadId);
  if (!proyecto || !visibilidad || !puedeVerProyecto(u, proyecto) || !puedeVerVisibilidad(u, visibilidad)) {
    return { error: "No encontrado" };
  }
  const t = texto(fd, "texto");
  if (!t) return { error: "Escribí un comentario" };
  escribir.comentario({
    entidad,
    entidadId,
    autorId: u.id,
    texto: t.slice(0, 4000),
    fecha: new Date().toISOString(),
    // Un comentario en algo interno siempre es interno.
    visibilidad: visibilidad === "interno" ? "interno" : visibilidadPara(u, texto(fd, "visibilidad")),
  });
  return listo();
}

// ---------- Administración: clientes, personas y proyectos ----------

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function nuevoCliente(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  if (u.rol !== "admin") return { error: "Solo el administrador puede crear clientes" };
  const nombre = texto(fd, "nombre");
  if (!nombre) return { error: "Escribí el nombre del cliente" };
  escribir.cliente({ nombre, rubro: texto(fd, "rubro") });
  return listo();
}

/**
 * Agrega una persona. Con clienteId, a ese cliente (directivo o integrante); sin clienteId, al equipo BIORG.
 * Al conectar Supabase, esto además le envía la invitación por email para que cree su contraseña.
 */
export async function nuevaPersona(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const clienteId = texto(fd, "clienteId") || null;
  const rol = texto(fd, "rol") as Rol;

  if (clienteId) {
    if (!getClienteSinControl(clienteId)) return { error: "Cliente no encontrado" };
    if (!puedeGestionarCliente(u, clienteId)) return { error: "No tenés permiso para agregar personas a este cliente" };
    if (rol !== "directivo" && rol !== "integrante") return { error: "Elegí el rol" };
  } else {
    if (u.rol !== "admin") return { error: "Solo el administrador puede sumar gente al equipo BIORG" };
    if (rol !== "consultor" && rol !== "admin") return { error: "Elegí el rol" };
  }

  const nombre = texto(fd, "nombre");
  const email = texto(fd, "email").toLowerCase();
  if (!nombre) return { error: "Escribí el nombre" };
  if (!EMAIL.test(email)) return { error: "Revisá el email" };
  if (emailEnUso(email)) return { error: "Ya hay una persona con ese email" };

  escribir.persona({ nombre, email, rol, clienteId, puesto: texto(fd, "puesto") || undefined });
  return listo();
}

/** Crea un proyecto (sin proyectoId) o edita uno existente (con proyectoId). */
export async function guardarProyecto(fd: FormData): Promise<Resultado & { id?: string }> {
  const u = await getUsuarioActual();
  const proyectoId = texto(fd, "proyectoId");
  const existente = proyectoId ? getProyectoSinControl(proyectoId) : undefined;
  const clienteId = existente?.clienteId ?? texto(fd, "clienteId");

  if (proyectoId && (!existente || !puedeEditarProyecto(u, existente))) return { error: "No tenés permiso para editar este proyecto" };
  if (!proyectoId && (!getClienteSinControl(clienteId) || !puedeCrearProyecto(u, clienteId))) {
    return { error: "No tenés permiso para crear proyectos en este cliente" };
  }

  const nombre = texto(fd, "nombre");
  const estado = texto(fd, "estado") as EstadoProyecto;
  const fechaInicio = texto(fd, "fechaInicio");
  const fechaFin = texto(fd, "fechaFin");
  const responsableId = texto(fd, "responsableId");
  if (!nombre) return { error: "Escribí el nombre del proyecto" };
  if (!(estado in ESTADO_PROYECTO_LABEL)) return { error: "Elegí el estado" };
  if (!FECHA.test(fechaInicio) || !FECHA.test(fechaFin)) return { error: "Elegí las fechas" };
  if (fechaFin < fechaInicio) return { error: "La fecha de fin no puede ser anterior al inicio" };

  // El equipo solo puede tener gente de BIORG o de este cliente.
  const valido = (id: string) => {
    const p = getPersona(id);
    return !!p && (esBiorg(p) || p.clienteId === clienteId);
  };
  const equipo = new Set(fd.getAll("participanteIds").map(String).filter(valido));
  if (!valido(responsableId)) return { error: "Elegí un responsable" };
  equipo.add(responsableId);
  // Quien lo crea o edita no se puede sacar a sí mismo (si no, dejaría de verlo).
  if (u.rol === "consultor") equipo.add(u.id);

  const datos = {
    nombre,
    descripcion: texto(fd, "descripcion"),
    estado,
    fechaInicio,
    fechaFin,
    responsableId,
    participanteIds: [...equipo],
  };

  if (existente) {
    escribir.actualizarProyecto(existente.id, datos);
    revalidatePath("/", "layout");
    return { ok: true, id: existente.id };
  }
  const nuevo = escribir.proyecto({ ...datos, clienteId });
  revalidatePath("/", "layout");
  return { ok: true, id: nuevo.id };
}
