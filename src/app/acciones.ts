"use server";

import { cookies, headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { enlaceValido, tipoDeEnlace } from "@/lib/formato";
import * as E from "@/lib/escritura";
import {
  COOKIE_USUARIO_DEMO,
  conDatos,
  emailEnUso,
  modoDemo,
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
  TIPO_ENLACE_LABEL,
  TIPO_EVENTO_LABEL,
  esBiorg,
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

async function nuevaTarea_(fd: FormData): Promise<Resultado> {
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

  await E.crearTarea({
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

async function nuevoObjetivo_(fd: FormData): Promise<Resultado> {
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

  await E.crearObjetivo({ proyectoId: p.id, titulo, descripcion: texto(fd, "descripcion"), responsableId, fechaInicio, fechaLimite });
  return listo();
}

// ---------- Línea de tiempo ----------

async function nuevoEvento_(fd: FormData): Promise<Resultado> {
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

  await E.crearEvento({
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
async function nuevoIssue_(fd: FormData): Promise<Resultado & { id?: string }> {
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

  const issueId = await E.crearIssue({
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
  const origen = texto(fd, "origen");
  await E.actualizarIssue(issueId, {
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

async function guardarAnalisis_(issueId: string, fd: FormData): Promise<Resultado> {
  const i = await issueEditable(issueId);
  if (!i) return { error: "No tenés permiso para editar este issue" };
  const porques = fd.getAll("porque").map((v) => String(v).trim()).filter(Boolean).slice(0, 5);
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
async function agregarEnlace_(fd: FormData): Promise<Resultado> {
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

  await E.crearArchivo({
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
  return listo();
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
  const nombre = texto(fd, "nombre");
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

  const nombre = texto(fd, "nombre");
  const email = texto(fd, "email").toLowerCase();
  if (!nombre) return { error: "Escribí el nombre" };
  if (!EMAIL.test(email)) return { error: "Revisá el email" };
  if (emailEnUso(email)) return { error: "Ya hay una persona con ese email" };

  const enlace = await E.crearPersona({ nombre, email, rol, clienteId, puesto: texto(fd, "puesto") || undefined }, await origen());
  revalidatePath("/", "layout");
  return { ok: true, enlace };
}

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
  return { ok: true, enlace: await E.enlaceDeAcceso(p.email, await origen()) };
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
      console.error(e);
      return { error: e instanceof Error ? e.message : "Ocurrió un error inesperado" } as R;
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
