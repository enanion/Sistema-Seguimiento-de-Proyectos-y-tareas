"use server";

import { cookies, headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { enlaceValido, tipoDeEnlace } from "@/lib/formato";
import { ErrorParaUsuario, mensajeDeError } from "@/lib/errores";
import * as E from "@/lib/escritura";
import { ErrorCalendario, probarCalendario } from "@/lib/disponibilidad";
import { horarioValido, normalizarCalendario, type Horario } from "@/lib/horario";
import type { TipoEliminable } from "@/lib/escritura";
import {
  COOKIE_USUARIO_DEMO,
  conDatos,
  emailEnUso,
  modoDemo,
  getArchivo,
  getAusencia,
  getClienteSinControl,
  getComentario,
  getDatoPersona,
  getDatosPersona,
  getEvento,
  getIssueSinControl,
  getNotaPersona,
  getObjetivo,
  getPersona,
  getPersonas,
  getProyectoSinControl,
  getProyectosVisibles,
  getTarea,
  getUsuarioActual,
  proyectoDeEntidad,
  puedeCrearProyecto,
  puedeEditarIssue,
  puedeEditarProyecto,
  puedeGestionarCliente,
  puedeVerNotas,
  puedeVerProyecto,
  puedeVerVisibilidad,
} from "@/lib/datos";
import {
  CATEGORIA_ARCHIVO_LABEL,
  COLORES_AVATAR,
  ESTADO_ISSUE_LABEL,
  ESTADO_PROYECTO_LABEL,
  ORIGEN_PROBLEMA_LABEL,
  TIPO_DATO_LABEL,
  TIPOS_DATO_ENLACE,
  TIPO_ENLACE_LABEL,
  TIPO_EVENTO_LABEL,
  esBiorg,
  type CategoriaArchivo,
  type ColorAvatar,
  type DefinicionProblema,
  type EstadoIssue,
  type EstadoProyecto,
  type EstadoTarea,
  type OrigenProblema,
  type Persona,
  type Proyecto,
  type Rol,
  type TipoDatoPersona,
  type TipoEntidad,
  type TipoEvento,
  type Visibilidad,
} from "@/lib/types";

type Resultado = { ok?: true; error?: string };

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
// Largo máximo de cualquier texto (las actas pueden ser largas; los títulos se recortan aparte).
const MAX_TEXTO = 20000;
const MAX_TITULO = 300;
const texto = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim().slice(0, MAX_TEXTO);
const tituloDe = (fd: FormData, k = "titulo") => texto(fd, k).slice(0, MAX_TITULO);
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
async function cambiarUsuarioDemo_(personaId: string) {
  if (!modoDemo() || !getPersona(personaId)) return;
  (await cookies()).set(COOKIE_USUARIO_DEMO, personaId, { path: "/", sameSite: "lax" });
  revalidatePath("/", "layout");
}

// ---------- Tareas ----------

async function cambiarEstadoTarea_(tareaId: string, estado: EstadoTarea): Promise<Resultado> {
  if (!["pendiente", "en_curso", "hecha"].includes(estado)) return { error: "Estado inválido" };
  const u = await getUsuarioActual();
  const t = getTarea(tareaId);
  const p = t && getProyectoSinControl(t.proyectoId);
  if (!t || !p || !puedeVerProyecto(u, p) || !puedeVerVisibilidad(u, t.visibilidad)) return { error: "Tarea no encontrada" };
  if (!puedeEditarProyecto(u, p) && t.responsableId !== u.id) return { error: "Solo podés actualizar tus propias tareas" };
  await E.cambiarEstadoTarea(tareaId, estado);
  return listo();
}

async function nuevaTarea_(fd: FormData): Promise<Resultado & { id?: string }> {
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

  const titulo = tituloDe(fd);
  const responsableId = texto(fd, "responsableId");
  const fechaLimite = texto(fd, "fechaLimite");
  if (!titulo) return { error: "Escribí qué hay que hacer" };
  if (!delEquipo(p, responsableId)) return { error: "Elegí un responsable del equipo" };
  if (!FECHA.test(fechaLimite)) return { error: "Elegí una fecha límite" };

  if (eventoId && getEvento(eventoId)?.proyectoId !== p.id) return { error: "Reunión inválida" };

  const id = await E.crearTarea({
    proyectoId: p.id,
    objetivoId,
    issueId,
    eventoId,
    titulo,
    responsableId,
    fechaLimite,
    visibilidad: visibilidadPara(u, texto(fd, "visibilidad")),
  });
  return { ...listo(), id };
}

// ---------- Objetivos ----------

async function nuevoObjetivo_(fd: FormData): Promise<Resultado & { id?: string }> {
  const u = await getUsuarioActual();
  const p = getProyectoSinControl(texto(fd, "proyectoId"));
  if (!p || !puedeEditarProyecto(u, p)) return { error: "No tenés permiso para agregar objetivos" };

  const titulo = tituloDe(fd);
  const responsableId = texto(fd, "responsableId");
  const fechaInicio = texto(fd, "fechaInicio");
  const fechaLimite = texto(fd, "fechaLimite");
  if (!titulo) return { error: "Escribí el objetivo" };
  if (!delEquipo(p, responsableId)) return { error: "Elegí un responsable del equipo" };
  if (!FECHA.test(fechaInicio) || !FECHA.test(fechaLimite)) return { error: "Elegí las fechas de inicio y límite" };
  if (fechaLimite < fechaInicio) return { error: "La fecha límite no puede ser anterior al inicio" };

  const id = await E.crearObjetivo({ proyectoId: p.id, titulo, descripcion: texto(fd, "descripcion"), responsableId, fechaInicio, fechaLimite });
  return { ...listo(), id };
}

// ---------- Línea de tiempo ----------

async function nuevoEvento_(fd: FormData): Promise<Resultado & { id?: string }> {
  const u = await getUsuarioActual();
  const p = getProyectoSinControl(texto(fd, "proyectoId"));
  if (!p || !puedeEditarProyecto(u, p)) return { error: "No tenés permiso para registrar eventos" };

  const tipo = texto(fd, "tipo") as TipoEvento;
  const titulo = tituloDe(fd);
  const fecha = texto(fd, "fecha");
  const participanteIds = fd.getAll("participanteIds").map(String).filter((id) => delEquipo(p, id));
  if (!(tipo in TIPO_EVENTO_LABEL)) return { error: "Elegí el tipo" };
  if (!titulo) return { error: "Escribí un título" };
  if (!FECHA.test(fecha)) return { error: "Elegí la fecha" };

  const id = await E.crearEvento({
    proyectoId: p.id,
    tipo,
    titulo,
    fecha,
    participanteIds,
    resumen: texto(fd, "resumen"),
    visibilidad: visibilidadPara(u, texto(fd, "visibilidad")),
  });
  return { ...listo(), id };
}

// ---------- Issues ----------

const DEFINICION_VACIA: DefinicionProblema = { esperado: "", real: "", donde: "", cuando: "", magnitud: "", origen: "" };

function definicionDesde(fd: FormData): DefinicionProblema {
  const origen = texto(fd, "origen");
  return {
    ...DEFINICION_VACIA,
    esperado: texto(fd, "esperado"),
    real: texto(fd, "real"),
    donde: texto(fd, "donde"),
    cuando: texto(fd, "cuando"),
    magnitud: texto(fd, "magnitud"),
    origen: origen in ORIGEN_PROBLEMA_LABEL ? (origen as OrigenProblema) : "",
  };
}

/** Cualquiera que vea el proyecto puede reportar un problema. */
async function nuevoIssue_(fd: FormData): Promise<Resultado & { id?: string }> {
  const u = await getUsuarioActual();
  const p = getProyectoSinControl(texto(fd, "proyectoId"));
  if (!p || !puedeVerProyecto(u, p)) return { error: "Proyecto no encontrado" };

  const titulo = tituloDe(fd);
  if (!titulo) return { error: "Escribí un título para el problema" };
  const tareaBloqueadaId = texto(fd, "tareaBloqueadaId") || undefined;
  const tarea = tareaBloqueadaId ? getTarea(tareaBloqueadaId) : undefined;
  if (tarea && tarea.proyectoId !== p.id) return { error: "Tarea inválida" };
  const objetivoId = texto(fd, "objetivoId") || tarea?.objetivoId;
  const responsableId = delEquipo(p, texto(fd, "responsableId")) ? texto(fd, "responsableId") : u.id;

  const issueId = await E.crearIssue({
    proyectoId: p.id,
    titulo,
    estado: "abierto",
    responsableId,
    fecha: hoy(),
    visibilidad: visibilidadPara(u, texto(fd, "visibilidad")),
    objetivoId: objetivoId && getObjetivo(objetivoId)?.proyectoId === p.id ? objetivoId : undefined,
    tareaBloqueadaId,
    // El formulario de la app manda solo "real"; el servidor MCP puede mandar la definición completa.
    definicion: definicionDesde(fd),
    porques: [],
    causaRaiz: "",
  });
  revalidatePath("/", "layout");
  return { ok: true, id: issueId };
}

async function issueEditable(id: string) {
  const u = await getUsuarioActual();
  const i = getIssueSinControl(id);
  return i && puedeEditarIssue(u, i) ? i : undefined;
}

async function guardarDefinicion_(issueId: string, fd: FormData): Promise<Resultado> {
  const i = await issueEditable(issueId);
  if (!i) return { error: "No tenés permiso para editar este issue" };
  await E.actualizarIssue(issueId, { definicion: definicionDesde(fd) });
  return listo();
}

async function guardarAnalisis_(issueId: string, fd: FormData): Promise<Resultado> {
  const i = await issueEditable(issueId);
  if (!i) return { error: "No tenés permiso para editar este issue" };
  const porques = fd.getAll("porque").map((v) => String(v).trim().slice(0, 2000)).filter(Boolean).slice(0, 5);
  await E.actualizarIssue(issueId, {
    porques,
    causaRaiz: texto(fd, "causaRaiz"),
    estado: i.estado === "abierto" && porques.length > 0 ? "en_analisis" : i.estado,
  });
  return listo();
}

async function cambiarEstadoIssue_(issueId: string, estado: EstadoIssue): Promise<Resultado> {
  const i = await issueEditable(issueId);
  if (!i) return { error: "No tenés permiso para editar este issue" };
  if (!(estado in ESTADO_ISSUE_LABEL)) return { error: "Estado inválido" };
  if (estado === "resuelto" && !i.causaRaiz.trim()) return { error: "Antes de resolverlo, definí la causa raíz" };
  await E.actualizarIssue(issueId, { estado });
  return listo();
}

// ---------- Documentos (enlaces) ----------

/** Agrega un enlace a un documento o carpeta (Google Drive u otro lugar). */
async function agregarEnlace_(fd: FormData): Promise<Resultado & { id?: string }> {
  const u = await getUsuarioActual();
  const p = getProyectoSinControl(texto(fd, "proyectoId"));
  if (!p || !puedeVerProyecto(u, p)) return { error: "Proyecto no encontrado" };

  const url = texto(fd, "url");
  if (!enlaceValido(url)) return { error: "Pegá un enlace válido (que empiece con https://)" };
  const tipo = tipoDeEnlace(url);
  const nombre = (texto(fd, "nombre") || TIPO_ENLACE_LABEL[tipo]).slice(0, 200);

  const categoria = texto(fd, "categoria") as CategoriaArchivo;
  if (!(categoria in CATEGORIA_ARCHIVO_LABEL)) return { error: "Elegí qué tipo de documento es" };
  if (categoria === "carpeta" && !puedeEditarProyecto(u, p)) return { error: "No tenés permiso para cambiar las carpetas del proyecto" };

  const issueId = texto(fd, "issueId") || undefined;
  const objetivoId = texto(fd, "objetivoId") || undefined;
  const eventoId = texto(fd, "eventoId") || undefined;
  if (issueId && getIssueSinControl(issueId)?.proyectoId !== p.id) return { error: "Issue inválido" };
  if (objetivoId && getObjetivo(objetivoId)?.proyectoId !== p.id) return { error: "Objetivo inválido" };
  if (eventoId && getEvento(eventoId)?.proyectoId !== p.id) return { error: "Reunión inválida" };

  const id = await E.crearArchivo({
    proyectoId: p.id,
    nombre,
    url,
    tipo,
    subidoPorId: u.id,
    fecha: hoy(),
    categoria,
    visibilidad: visibilidadPara(u, texto(fd, "visibilidad")),
    estado: texto(fd, "estado") === "borrador" ? "borrador" : "final",
    issueId,
    objetivoId,
    eventoId,
  });
  return { ...listo(), id };
}

// ---------- Comentarios ----------

async function nuevoComentario_(entidad: TipoEntidad, entidadId: string, fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const { proyecto, visibilidad } = proyectoDeEntidad(entidad, entidadId);
  if (!proyecto || !visibilidad || !puedeVerProyecto(u, proyecto) || !puedeVerVisibilidad(u, visibilidad)) {
    return { error: "No encontrado" };
  }
  const t = texto(fd, "texto");
  if (!t) return { error: "Escribí un comentario" };
  await E.crearComentario({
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

async function nuevoCliente_(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  if (u.rol !== "admin") return { error: "Solo el administrador puede crear clientes" };
  const nombre = tituloDe(fd, "nombre");
  if (!nombre) return { error: "Escribí el nombre del cliente" };
  await E.crearCliente({ nombre, rubro: texto(fd, "rubro") });
  return listo();
}

/**
 * Agrega una persona. Con clienteId, a ese cliente (directivo o integrante); sin clienteId, al equipo BIORG.
 * Devuelve un enlace para que la persona cree su contraseña (se comparte por WhatsApp o email).
 */
async function nuevaPersona_(fd: FormData): Promise<Resultado & { enlace?: string }> {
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

  const nombre = tituloDe(fd, "nombre");
  const email = texto(fd, "email").toLowerCase();
  if (!nombre) return { error: "Escribí el nombre" };
  if (!EMAIL.test(email)) return { error: "Revisá el email" };
  if (emailEnUso(email)) return { error: "Ya hay una persona con ese email" };

  const enlace = await E.crearPersona({ nombre, email, rol, clienteId, puesto: texto(fd, "puesto").slice(0, MAX_TITULO) || undefined }, await origen());
  await E.registrarAuditoria(u.id, "crear_persona", { email, rol, cliente_id: clienteId });
  revalidatePath("/", "layout");
  return { ok: true, enlace };
}

const MAX_ROL_EQUIPO = 80;

/** Crea un proyecto (sin proyectoId) o edita uno existente (con proyectoId). */
async function guardarProyecto_(fd: FormData): Promise<Resultado & { id?: string }> {
  const u = await getUsuarioActual();
  const proyectoId = texto(fd, "proyectoId");
  const existente = proyectoId ? getProyectoSinControl(proyectoId) : undefined;
  const clienteId = existente?.clienteId ?? texto(fd, "clienteId");

  if (proyectoId && (!existente || !puedeEditarProyecto(u, existente))) return { error: "No tenés permiso para editar este proyecto" };
  if (!proyectoId && (!getClienteSinControl(clienteId) || !puedeCrearProyecto(u, clienteId))) {
    return { error: "No tenés permiso para crear proyectos en este cliente" };
  }

  const nombre = tituloDe(fd, "nombre");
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

  // Rol de cada uno en este proyecto (opcional): llega como "rol_<id de la persona>".
  const rolesEquipo: Record<string, string> = {};
  for (const id of equipo) {
    const rol = texto(fd, `rol_${id}`).slice(0, MAX_ROL_EQUIPO);
    if (rol) rolesEquipo[id] = rol;
  }

  const datos = {
    nombre,
    descripcion: texto(fd, "descripcion"),
    estado,
    fechaInicio,
    fechaFin,
    responsableId,
    participanteIds: [...equipo],
    rolesEquipo,
  };

  if (existente) {
    await E.actualizarProyecto(existente.id, datos);
    revalidatePath("/", "layout");
    return { ok: true, id: existente.id };
  }
  const nuevoId = await E.crearProyecto({ ...datos, clienteId });
  revalidatePath("/", "layout");
  return { ok: true, id: nuevoId };
}

/** Genera un enlace nuevo para que una persona entre y elija su contraseña (también si la olvidó). */
async function generarEnlaceAcceso_(personaId: string): Promise<Resultado & { enlace?: string }> {
  const u = await getUsuarioActual();
  const p = getPersona(personaId);
  if (!p) return { error: "Persona no encontrada" };
  const permitido = p.clienteId ? puedeGestionarCliente(u, p.clienteId) : u.rol === "admin";
  if (!permitido) return { error: "No tenés permiso para generar el acceso de esta persona" };
  // Con este enlace se elige una contraseña nueva y se entra como esa persona. Si ya usa la plataforma,
  // solo el administrador lo puede generar (si no, alguien podría quedarse con la cuenta de otro).
  if (u.rol !== "admin" && p.id !== u.id && (await E.yaInicioSesion(p.id))) {
    return { error: "Esta persona ya usa la plataforma. Si perdió su contraseña, pedile el enlace al administrador de BIORG." };
  }
  const enlace = await E.enlaceDeAcceso(p.email, await origen());
  await E.registrarAuditoria(u.id, "generar_enlace_acceso", { persona_id: p.id, email: p.email });
  return { ok: true, enlace };
}

// ---------- Edición ----------

/** Quién puede editar o dar de baja a una persona: la gente de un cliente, quien gestiona ese cliente; el equipo BIORG, el admin. */
function puedeGestionarPersona(u: Persona, p: Persona): boolean {
  return p.clienteId ? puedeGestionarCliente(u, p.clienteId) : u.rol === "admin";
}

function proyectoEditable(u: Persona, proyectoId: string): Proyecto | undefined {
  const p = getProyectoSinControl(proyectoId);
  return p && puedeEditarProyecto(u, p) ? p : undefined;
}

async function editarTarea_(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const t = getTarea(texto(fd, "id"));
  const p = t && proyectoEditable(u, t.proyectoId);
  if (!t || !p || !puedeVerVisibilidad(u, t.visibilidad)) return { error: "No tenés permiso para editar esta tarea" };
  const titulo = tituloDe(fd);
  const responsableId = texto(fd, "responsableId");
  const fechaLimite = texto(fd, "fechaLimite");
  if (!titulo) return { error: "Escribí qué hay que hacer" };
  if (!delEquipo(p, responsableId)) return { error: "Elegí un responsable del equipo" };
  if (!FECHA.test(fechaLimite)) return { error: "Elegí una fecha límite" };
  await E.editarTarea(t.id, { titulo, responsableId, fechaLimite, visibilidad: visibilidadPara(u, texto(fd, "visibilidad")) });
  return listo();
}

async function editarObjetivo_(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const o = getObjetivo(texto(fd, "id"));
  const p = o && proyectoEditable(u, o.proyectoId);
  if (!o || !p) return { error: "No tenés permiso para editar este objetivo" };
  const titulo = tituloDe(fd);
  const responsableId = texto(fd, "responsableId");
  const fechaInicio = texto(fd, "fechaInicio");
  const fechaLimite = texto(fd, "fechaLimite");
  if (!titulo) return { error: "Escribí el objetivo" };
  if (!delEquipo(p, responsableId)) return { error: "Elegí un responsable del equipo" };
  if (!FECHA.test(fechaInicio) || !FECHA.test(fechaLimite)) return { error: "Elegí las fechas de inicio y límite" };
  if (fechaLimite < fechaInicio) return { error: "La fecha límite no puede ser anterior al inicio" };
  await E.editarObjetivo(o.id, { titulo, descripcion: texto(fd, "descripcion"), responsableId, fechaInicio, fechaLimite });
  return listo();
}

async function editarEvento_(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const e = getEvento(texto(fd, "id"));
  const p = e && proyectoEditable(u, e.proyectoId);
  if (!e || !p || !puedeVerVisibilidad(u, e.visibilidad)) return { error: "No tenés permiso para editar este registro" };
  const tipo = texto(fd, "tipo") as TipoEvento;
  const titulo = tituloDe(fd);
  const fecha = texto(fd, "fecha");
  if (!(tipo in TIPO_EVENTO_LABEL)) return { error: "Elegí el tipo" };
  if (!titulo) return { error: "Escribí un título" };
  if (!FECHA.test(fecha)) return { error: "Elegí la fecha" };
  await E.editarEvento(e.id, {
    tipo,
    titulo,
    fecha,
    resumen: texto(fd, "resumen"),
    visibilidad: visibilidadPara(u, texto(fd, "visibilidad")),
    participanteIds: fd.getAll("participanteIds").map(String).filter((id) => delEquipo(p, id)),
  });
  return listo();
}

async function editarEnlace_(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const a = getArchivo(texto(fd, "id"));
  const p = a && getProyectoSinControl(a.proyectoId);
  if (!a || !p || !puedeVerProyecto(u, p) || !puedeVerVisibilidad(u, a.visibilidad)) return { error: "Documento no encontrado" };
  if (!puedeEditarProyecto(u, p) && a.subidoPorId !== u.id) return { error: "Solo podés editar los documentos que agregaste" };
  const url = texto(fd, "url");
  if (!enlaceValido(url)) return { error: "Pegá un enlace válido (que empiece con https://)" };
  const categoria = texto(fd, "categoria") as CategoriaArchivo;
  if (!(categoria in CATEGORIA_ARCHIVO_LABEL)) return { error: "Elegí qué tipo de documento es" };
  if (categoria === "carpeta" && !puedeEditarProyecto(u, p)) return { error: "No tenés permiso para cambiar las carpetas del proyecto" };
  const tipo = tipoDeEnlace(url);
  await E.editarArchivo(a.id, {
    nombre: (texto(fd, "nombre") || TIPO_ENLACE_LABEL[tipo]).slice(0, 200),
    url,
    tipo,
    categoria,
    estado: texto(fd, "estado") === "borrador" ? "borrador" : "final",
    visibilidad: visibilidadPara(u, texto(fd, "visibilidad")),
  });
  return listo();
}

async function editarIssue_(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const i = getIssueSinControl(texto(fd, "id"));
  const p = i && getProyectoSinControl(i.proyectoId);
  if (!i || !p || !puedeEditarIssue(u, i)) return { error: "No tenés permiso para editar este issue" };
  const titulo = tituloDe(fd);
  const responsableId = texto(fd, "responsableId");
  if (!titulo) return { error: "Escribí un título" };
  if (!delEquipo(p, responsableId)) return { error: "Elegí un responsable del equipo" };
  await E.editarIssue(i.id, { titulo, responsableId, visibilidad: visibilidadPara(u, texto(fd, "visibilidad")) });
  return listo();
}

async function editarCliente_(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const c = getClienteSinControl(texto(fd, "id"));
  if (!c || u.rol !== "admin") return { error: "Solo el administrador puede editar clientes" };
  const nombre = tituloDe(fd, "nombre");
  if (!nombre) return { error: "Escribí el nombre del cliente" };
  await E.editarCliente(c.id, { nombre, rubro: texto(fd, "rubro") });
  return listo();
}

async function editarPersona_(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const p = getPersona(texto(fd, "id"));
  if (!p || !puedeGestionarPersona(u, p)) return { error: "No tenés permiso para editar a esta persona" };
  const rol = texto(fd, "rol") as Rol;
  const permitidos: Rol[] = p.clienteId ? ["directivo", "integrante"] : ["admin", "consultor"];
  if (!permitidos.includes(rol)) return { error: "Elegí el rol" };
  if (p.id === u.id && rol !== u.rol) return { error: "No podés cambiar tu propio rol" };
  const nombre = tituloDe(fd, "nombre");
  const email = texto(fd, "email").toLowerCase();
  if (!nombre) return { error: "Escribí el nombre" };
  if (!EMAIL.test(email)) return { error: "Revisá el email" };
  const cambiaEmail = email !== p.email.toLowerCase();
  if (cambiaEmail && emailEnUso(email)) return { error: "Ya hay una persona con ese email" };
  // Cambiar el email de alguien que ya usa la plataforma permitiría quedarse con su cuenta: solo el admin.
  if (cambiaEmail && u.rol !== "admin" && (await E.yaInicioSesion(p.id))) {
    return { error: "Esta persona ya usa la plataforma: para cambiarle el email, pedíselo al administrador de BIORG." };
  }
  await E.editarPersona(p.id, p.email, { nombre, email, rol, puesto: texto(fd, "puesto").slice(0, MAX_TITULO) || undefined });
  if (cambiaEmail || rol !== p.rol) {
    await E.registrarAuditoria(u.id, "editar_persona", {
      persona_id: p.id,
      ...(cambiaEmail && { email_anterior: p.email, email_nuevo: email }),
      ...(rol !== p.rol && { rol_anterior: p.rol, rol_nuevo: rol }),
    });
  }
  return listo();
}

/** Cada persona elige su propio avatar: un emoji (opcional) y un color. */
async function guardarPerfil_(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const emoji = texto(fd, "emoji");
  const color = texto(fd, "color");
  if (emoji) {
    const grafemas = [...new Intl.Segmenter("es", { granularity: "grapheme" }).segment(emoji)];
    if (grafemas.length !== 1 || emoji.length > 16 || /[\p{L}\p{N}]/u.test(emoji)) return { error: "Elegí un solo emoji" };
  }
  if (color && !(COLORES_AVATAR as readonly string[]).includes(color)) return { error: "Elegí un color" };
  await E.editarPerfil(u.id, { emoji: emoji || undefined, color: (color || undefined) as ColorAvatar | undefined });
  return listo();
}

// ---------- Ficha de cada persona ----------
// Cada persona edita solo su propia ficha (ni siquiera el administrador cambia la de otro).

const TELEFONO = /^\+?\d[\d ().-]{5,24}$/;

/** Agrega un dato a la ficha propia (sin id) o edita uno existente (con id). */
async function guardarDatoPersona_(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const id = texto(fd, "id");
  const existente = id ? getDatoPersona(id) : undefined;
  if (id && existente?.personaId !== u.id) return { error: "Solo podés cambiar los datos de tu propia ficha" };

  const tipo = texto(fd, "tipo") as TipoDatoPersona;
  if (!(tipo in TIPO_DATO_LABEL)) return { error: "Elegí qué dato es" };
  const valor = texto(fd, "valor").slice(0, 4000);
  let etiqueta = texto(fd, "etiqueta").slice(0, 200);

  // Horario de reuniones: se arma con los días tildados y la franja; hay uno solo por persona.
  if (tipo === "horario") {
    const h: Horario = {
      dias: fd.getAll("dias").map(Number).filter((d) => Number.isInteger(d)).sort(),
      desde: texto(fd, "desde"),
      hasta: texto(fd, "hasta"),
    };
    if (!h.dias.length) return { error: "Tildá al menos un día" };
    if (!horarioValido(h)) return { error: "Revisá el horario: la hora de fin tiene que ser posterior a la de inicio" };
    const actual = existente ?? getDatosPersona(u, u.id).find((d) => d.tipo === "horario");
    const datos = { tipo, etiqueta: "", valor: JSON.stringify(h), visibilidad: "compartido" as Visibilidad };
    if (actual) await E.editarDatoPersona(actual.id, datos);
    else await E.crearDatoPersona(u.id, datos);
    return listo();
  }

  // Calendario conectado: solo de Google, Outlook o iCloud, y se prueba que se pueda leer antes de guardarlo.
  if (tipo === "calendario") {
    const url = normalizarCalendario(valor);
    if (!url) return { error: "Pegá la dirección en formato iCal de tu calendario de Google, Outlook o iCloud (empieza con https:// o webcal://)" };
    try {
      await probarCalendario(url);
    } catch (e) {
      if (e instanceof ErrorCalendario) return { error: e.message };
      throw e;
    }
    // Nadie más ve la dirección: se guarda como interna y la base solo se la muestra a su dueño.
    const datos = { tipo, etiqueta: etiqueta || "Calendario", valor: url, visibilidad: "interno" as Visibilidad };
    if (existente) await E.editarDatoPersona(existente.id, datos);
    else await E.crearDatoPersona(u.id, datos);
    return listo();
  }

  if (!valor) return { error: "Completá el dato" };
  if (TIPOS_DATO_ENLACE.includes(tipo)) {
    if (!enlaceValido(valor)) return { error: "Pegá un enlace válido (que empiece con https://)" };
    if (tipo === "documento" && !etiqueta) etiqueta = TIPO_ENLACE_LABEL[tipoDeEnlace(valor)];
  }
  if ((tipo === "whatsapp" || tipo === "telefono") && (!TELEFONO.test(valor) || valor.replace(/\D/g, "").length < 6)) {
    return { error: "Revisá el número: solo números, espacios y el + del código de país" };
  }
  // En la ficha propia cualquiera puede elegir: lo ven todos los que pueden ver la ficha, o solo el equipo BIORG.
  const visibilidad: Visibilidad = texto(fd, "visibilidad") === "interno" ? "interno" : "compartido";

  const datos = { tipo, etiqueta, valor, visibilidad };
  if (existente) await E.editarDatoPersona(existente.id, datos);
  else await E.crearDatoPersona(u.id, datos);
  return listo();
}

/** El equipo BIORG deja una nota interna sobre una persona (nunca la ve la gente del cliente ni la propia persona). */
async function nuevaNotaPersona_(personaId: string, fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const p = getPersona(personaId);
  if (!p || !puedeVerNotas(u, p)) return { error: "No tenés permiso para dejar notas sobre esta persona" };
  const t = texto(fd, "texto").slice(0, 4000);
  if (!t) return { error: "Escribí la nota" };
  await E.crearNotaPersona({ personaId: p.id, autorId: u.id, texto: t, fecha: new Date().toISOString() });
  return listo();
}

/** Cada persona carga sus propias ausencias (vacaciones, licencias, viajes). */
async function nuevaAusencia_(fd: FormData): Promise<Resultado> {
  const u = await getUsuarioActual();
  const desde = texto(fd, "desde");
  const hasta = texto(fd, "hasta") || desde;
  if (!FECHA.test(desde) || !FECHA.test(hasta)) return { error: "Elegí las fechas" };
  if (hasta < desde) return { error: "La fecha de vuelta no puede ser anterior a la de salida" };
  if (hasta < hoy()) return { error: "Esa ausencia ya terminó" };
  await E.crearAusencia({
    personaId: u.id,
    desde,
    hasta,
    motivo: texto(fd, "motivo").slice(0, 300),
    visibilidad: texto(fd, "visibilidad") === "interno" ? "interno" : "compartido",
  });
  return listo();
}

// ---------- Eliminación ----------

async function eliminar_(tipo: TipoEliminable, id: string): Promise<Resultado> {
  const u = await getUsuarioActual();
  const sinPermiso = { error: "No tenés permiso para eliminar esto" };
  switch (tipo) {
    case "dato_persona": {
      if (getDatoPersona(id)?.personaId !== u.id) return { error: "Solo podés borrar los datos de tu propia ficha" };
      break;
    }
    case "ausencia": {
      if (getAusencia(id)?.personaId !== u.id) return { error: "Solo podés borrar tus propias ausencias" };
      break;
    }
    case "nota_persona": {
      const n = getNotaPersona(id);
      const p = n && getPersona(n.personaId);
      if (!n || !p || !puedeVerNotas(u, p) || (n.autorId !== u.id && u.rol !== "admin")) {
        return { error: "Solo podés borrar tus propias notas" };
      }
      break;
    }
    case "tarea": {
      const t = getTarea(id);
      if (!t || !proyectoEditable(u, t.proyectoId) || !puedeVerVisibilidad(u, t.visibilidad)) return sinPermiso;
      break;
    }
    case "objetivo": {
      const o = getObjetivo(id);
      if (!o || !proyectoEditable(u, o.proyectoId)) return sinPermiso;
      break;
    }
    case "evento": {
      const e = getEvento(id);
      if (!e || !proyectoEditable(u, e.proyectoId) || !puedeVerVisibilidad(u, e.visibilidad)) return sinPermiso;
      break;
    }
    case "archivo": {
      const a = getArchivo(id);
      const p = a && getProyectoSinControl(a.proyectoId);
      if (!a || !p || !puedeVerProyecto(u, p) || !puedeVerVisibilidad(u, a.visibilidad)) return sinPermiso;
      if (!puedeEditarProyecto(u, p) && a.subidoPorId !== u.id) return { error: "Solo podés eliminar los documentos que agregaste" };
      break;
    }
    case "issue": {
      const i = getIssueSinControl(id);
      if (!i || !proyectoEditable(u, i.proyectoId) || !puedeVerVisibilidad(u, i.visibilidad)) return sinPermiso;
      break;
    }
    case "comentario": {
      const c = getComentario(id);
      if (!c || c.autorId !== u.id) return { error: "Solo podés borrar tus propios comentarios" };
      break;
    }
    case "persona": {
      const p = getPersona(id);
      if (!p || !puedeGestionarPersona(u, p)) return sinPermiso;
      if (p.id === u.id) return { error: "No podés darte de baja a vos mismo" };
      break;
    }
    case "cliente": {
      if (u.rol !== "admin" || !getClienteSinControl(id)) return sinPermiso;
      if ((await getProyectosVisibles(id)).length) return { error: "Primero eliminá los proyectos de este cliente" };
      if (getPersonas().some((p) => p.clienteId === id)) return { error: "Primero da de baja a las personas de este cliente" };
      break;
    }
    case "proyecto": {
      if (u.rol !== "admin" || !getProyectoSinControl(id)) return { error: "Solo el administrador puede eliminar proyectos" };
      break;
    }
    default:
      return sinPermiso;
  }
  await E.eliminar(tipo, id);
  if (tipo === "persona" || tipo === "cliente" || tipo === "proyecto") await E.registrarAuditoria(u.id, `eliminar_${tipo}`, { id });
  return listo();
}

// ---------- Envoltorio de todas las acciones ----------
// Carga los datos del usuario, ejecuta la acción y convierte los errores inesperados en un mensaje.

async function origen(): Promise<string> {
  const h = await headers();
  const o = h.get("origin");
  if (o) return o;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
}

function envolver<A extends unknown[], R>(fn: (...a: A) => Promise<R>) {
  // Todas las acciones devuelven { error } cuando algo falla, así que el tipo se mantiene.
  return async (...a: A): Promise<R> => {
    try {
      return await conDatos(() => fn(...a));
    } catch (e) {
      unstable_rethrow(e);
      if (!(e instanceof ErrorParaUsuario)) console.error(e);
      return { error: mensajeDeError(e) } as R;
    }
  };
}

export async function cambiarUsuarioDemo(...a: Parameters<typeof cambiarUsuarioDemo_>) {
  return envolver(cambiarUsuarioDemo_)(...a);
}
export async function cambiarEstadoTarea(...a: Parameters<typeof cambiarEstadoTarea_>) {
  return envolver(cambiarEstadoTarea_)(...a);
}
export async function nuevaTarea(...a: Parameters<typeof nuevaTarea_>) {
  return envolver(nuevaTarea_)(...a);
}
export async function nuevoObjetivo(...a: Parameters<typeof nuevoObjetivo_>) {
  return envolver(nuevoObjetivo_)(...a);
}
export async function nuevoEvento(...a: Parameters<typeof nuevoEvento_>) {
  return envolver(nuevoEvento_)(...a);
}
export async function nuevoIssue(...a: Parameters<typeof nuevoIssue_>) {
  return envolver(nuevoIssue_)(...a);
}
export async function guardarDefinicion(...a: Parameters<typeof guardarDefinicion_>) {
  return envolver(guardarDefinicion_)(...a);
}
export async function guardarAnalisis(...a: Parameters<typeof guardarAnalisis_>) {
  return envolver(guardarAnalisis_)(...a);
}
export async function cambiarEstadoIssue(...a: Parameters<typeof cambiarEstadoIssue_>) {
  return envolver(cambiarEstadoIssue_)(...a);
}
export async function agregarEnlace(...a: Parameters<typeof agregarEnlace_>) {
  return envolver(agregarEnlace_)(...a);
}
export async function nuevoComentario(...a: Parameters<typeof nuevoComentario_>) {
  return envolver(nuevoComentario_)(...a);
}
export async function nuevoCliente(...a: Parameters<typeof nuevoCliente_>) {
  return envolver(nuevoCliente_)(...a);
}
export async function nuevaPersona(...a: Parameters<typeof nuevaPersona_>) {
  return envolver(nuevaPersona_)(...a);
}
export async function guardarProyecto(...a: Parameters<typeof guardarProyecto_>) {
  return envolver(guardarProyecto_)(...a);
}
export async function generarEnlaceAcceso(...a: Parameters<typeof generarEnlaceAcceso_>) {
  return envolver(generarEnlaceAcceso_)(...a);
}
export async function editarTarea(...a: Parameters<typeof editarTarea_>) {
  return envolver(editarTarea_)(...a);
}
export async function editarObjetivo(...a: Parameters<typeof editarObjetivo_>) {
  return envolver(editarObjetivo_)(...a);
}
export async function editarEvento(...a: Parameters<typeof editarEvento_>) {
  return envolver(editarEvento_)(...a);
}
export async function editarEnlace(...a: Parameters<typeof editarEnlace_>) {
  return envolver(editarEnlace_)(...a);
}
export async function editarIssue(...a: Parameters<typeof editarIssue_>) {
  return envolver(editarIssue_)(...a);
}
export async function editarCliente(...a: Parameters<typeof editarCliente_>) {
  return envolver(editarCliente_)(...a);
}
export async function editarPersona(...a: Parameters<typeof editarPersona_>) {
  return envolver(editarPersona_)(...a);
}
export async function eliminar(...a: Parameters<typeof eliminar_>) {
  return envolver(eliminar_)(...a);
}
export async function guardarPerfil(...a: Parameters<typeof guardarPerfil_>) {
  return envolver(guardarPerfil_)(...a);
}
export async function guardarDatoPersona(...a: Parameters<typeof guardarDatoPersona_>) {
  return envolver(guardarDatoPersona_)(...a);
}
export async function nuevaNotaPersona(...a: Parameters<typeof nuevaNotaPersona_>) {
  return envolver(nuevaNotaPersona_)(...a);
}
export async function nuevaAusencia(...a: Parameters<typeof nuevaAusencia_>) {
  return envolver(nuevaAusencia_)(...a);
}
