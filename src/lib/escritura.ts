import "server-only";

// Escrituras: en Supabase si está configurado; en memoria (datos de ejemplo) en modo demo.
// Los permisos ya los validó la acción que llama (src/app/acciones.ts). Además:
// - lo que hace el propio usuario va con su sesión, así la base vuelve a controlar los permisos (RLS);
// - crear clientes, personas y proyectos va con la clave secreta, porque necesita pasos que la
//   persona todavía no tiene permitidos (por ejemplo, sumarse al equipo de un proyecto recién creado).

import * as ejemplo from "./datos-ejemplo";
import { MODO_DEMO } from "./supabase/config";
import { supabaseAdmin, supabaseUsuario } from "./supabase/servidor";
import { getEvento, getIssueSinControl, getTarea } from "./datos";
import { ErrorParaUsuario, errorDeGuardado } from "./errores";
import type {
  Archivo,
  Ausencia,
  Cliente,
  Comentario,
  DatoPersona,
  EstadoTarea,
  Evento,
  Issue,
  NotaPersona,
  Objetivo,
  Persona,
  Proyecto,
  Tarea,
} from "./types";

const nuevoId = (prefijo: string) => `${prefijo}-${crypto.randomUUID().slice(0, 8)}`;

type ErrorBase = { message: string; code?: string };

/**
 * ¿La API de Supabase no conoce la tabla o columna que se quiere guardar? Pasa si todavía no se corrió
 * una migración nueva. (No se usan los códigos de Postgres: esos también aparecen por errores dentro de
 * un control de la base, y el aviso de "falta la migración" sería engañoso.)
 */
const faltaEsquema = (e: ErrorBase) => e.code === "PGRST204" || e.code === "PGRST205";
const FALTA_MIGRACION = "Falta actualizar la base de datos: corré en Supabase la migración 0005_fichas_personas.sql.";

function chequear<T>(r: { data: T | null; error: ErrorBase | null }, que: string): T {
  if (r.error && faltaEsquema(r.error)) {
    console.error(`No se pudo guardar ${que}:`, r.error);
    throw new ErrorParaUsuario(FALTA_MIGRACION);
  }
  if (r.error) throw errorDeGuardado(`guardar ${que}`, r.error);
  return r.data as T;
}

const nulo = (v: string | undefined | null) => (v ? v : null);

export async function crearTarea(d: Omit<Tarea, "id" | "estado">): Promise<string> {
  if (MODO_DEMO) {
    const t: Tarea = { ...d, id: nuevoId("t"), estado: "pendiente" };
    ejemplo.tareas.push(t);
    return t.id;
  }
  const sb = await supabaseUsuario();
  const fila = chequear(
    await sb
      .from("tareas")
      .insert({
        proyecto_id: d.proyectoId,
        titulo: d.titulo,
        responsable_id: d.responsableId,
        fecha_limite: d.fechaLimite,
        visibilidad: d.visibilidad,
        objetivo_id: nulo(d.objetivoId),
        issue_id: nulo(d.issueId),
        evento_id: nulo(d.eventoId),
      })
      .select("id")
      .single<{ id: string }>(),
    "la tarea",
  );
  return String(fila.id);
}

export async function cambiarEstadoTarea(id: string, estado: EstadoTarea) {
  if (MODO_DEMO) {
    const t = getTarea(id);
    if (t) t.estado = estado;
    return;
  }
  const sb = await supabaseUsuario();
  chequear(await sb.from("tareas").update({ estado }).eq("id", id), "el estado");
}

export async function crearObjetivo(d: Omit<Objetivo, "id">): Promise<string> {
  if (MODO_DEMO) {
    const o: Objetivo = { ...d, id: nuevoId("o") };
    ejemplo.objetivos.push(o);
    return o.id;
  }
  const sb = await supabaseUsuario();
  const fila = chequear(
    await sb
      .from("objetivos")
      .insert({
        proyecto_id: d.proyectoId,
        titulo: d.titulo,
        descripcion: d.descripcion,
        responsable_id: d.responsableId,
        fecha_inicio: d.fechaInicio,
        fecha_limite: d.fechaLimite,
      })
      .select("id")
      .single<{ id: string }>(),
    "el objetivo",
  );
  return String(fila.id);
}

export async function crearEvento(d: Omit<Evento, "id">): Promise<string> {
  if (MODO_DEMO) {
    const e: Evento = { ...d, id: nuevoId("ev") };
    ejemplo.eventos.push(e);
    return e.id;
  }
  const sb = await supabaseUsuario();
  const fila = chequear(
    await sb
      .from("eventos")
      .insert({
        proyecto_id: d.proyectoId,
        tipo: d.tipo,
        titulo: d.titulo,
        fecha: d.fecha,
        resumen: d.resumen,
        visibilidad: d.visibilidad,
      })
      .select("id")
      .single<{ id: string }>(),
    "el registro",
  );
  const id = String(fila.id);
  if (d.participanteIds.length) {
    chequear(
      await sb.from("evento_participantes").insert(d.participanteIds.map((persona_id) => ({ evento_id: id, persona_id }))),
      "los participantes",
    );
  }
  return id;
}

export async function crearIssue(d: Omit<Issue, "id">): Promise<string> {
  if (MODO_DEMO) {
    const i: Issue = { ...d, id: nuevoId("i") };
    ejemplo.issues.push(i);
    return i.id;
  }
  const sb = await supabaseUsuario();
  const fila = chequear(
    await sb
      .from("issues")
      .insert({
        proyecto_id: d.proyectoId,
        titulo: d.titulo,
        estado: d.estado,
        responsable_id: d.responsableId,
        fecha: d.fecha,
        visibilidad: d.visibilidad,
        objetivo_id: nulo(d.objetivoId),
        tarea_bloqueada_id: nulo(d.tareaBloqueadaId),
        def_real: d.definicion.real,
      })
      .select("id")
      .single<{ id: string }>(),
    "el issue",
  );
  return String(fila.id);
}

export async function actualizarIssue(id: string, c: Partial<Pick<Issue, "definicion" | "porques" | "causaRaiz" | "estado">>) {
  if (MODO_DEMO) {
    const i = getIssueSinControl(id);
    if (i) Object.assign(i, c);
    return;
  }
  const fila: Record<string, unknown> = {};
  if (c.definicion) {
    fila.def_esperado = c.definicion.esperado;
    fila.def_real = c.definicion.real;
    fila.def_donde = c.definicion.donde;
    fila.def_cuando = c.definicion.cuando;
    fila.def_magnitud = c.definicion.magnitud;
    fila.def_origen = c.definicion.origen || null;
  }
  if (c.porques) fila.porques = c.porques;
  if (c.causaRaiz !== undefined) fila.causa_raiz = c.causaRaiz;
  if (c.estado) fila.estado = c.estado;
  const sb = await supabaseUsuario();
  chequear(await sb.from("issues").update(fila).eq("id", id), "el issue");
}

export async function crearArchivo(d: Omit<Archivo, "id" | "subidoPorId" | "fecha"> & { subidoPorId: string; fecha: string }): Promise<string> {
  if (MODO_DEMO) {
    const id = nuevoId("a");
    ejemplo.archivos.push({ ...d, id });
    return id;
  }
  const sb = await supabaseUsuario();
  const fila = chequear(
    await sb.from("archivos").insert({
      proyecto_id: d.proyectoId,
      nombre: d.nombre,
      url: d.url,
      tipo: d.tipo,
      categoria: d.categoria,
      visibilidad: d.visibilidad,
      estado: d.estado,
      objetivo_id: nulo(d.objetivoId),
      evento_id: nulo(d.eventoId),
      issue_id: nulo(d.issueId),
    }).select("id").single<{ id: string }>(),
    "el enlace",
  );
  return String(fila.id);
}

export async function crearComentario(d: Omit<Comentario, "id">) {
  if (MODO_DEMO) {
    ejemplo.comentarios.push({ ...d, id: nuevoId("cm") });
    return;
  }
  const item = d.entidad === "tarea" ? getTarea(d.entidadId) : d.entidad === "issue" ? getIssueSinControl(d.entidadId) : getEvento(d.entidadId);
  if (!item) throw new Error("No se encontró el elemento comentado");
  const sb = await supabaseUsuario();
  chequear(
    await sb.from("comentarios").insert({
      entidad: d.entidad,
      entidad_id: d.entidadId,
      proyecto_id: item.proyectoId,
      autor_id: d.autorId,
      texto: d.texto,
      visibilidad: d.visibilidad,
    }),
    "el comentario",
  );
}

// ---------- Administración (con la clave secreta, después de validar permisos en la acción) ----------

export async function crearCliente(d: Omit<Cliente, "id">) {
  if (MODO_DEMO) {
    ejemplo.clientes.push({ ...d, id: nuevoId("c") });
    return;
  }
  chequear(await supabaseAdmin().from("clientes").insert({ nombre: d.nombre, rubro: d.rubro || null }), "el cliente");
}

/**
 * Crea la persona y su usuario, y devuelve un enlace para que cree su contraseña.
 * El enlace se comparte a mano (WhatsApp, email), así no depende del envío de emails de Supabase.
 */
export async function crearPersona(d: Omit<Persona, "id">, origen: string): Promise<string> {
  if (MODO_DEMO) {
    ejemplo.personas.push({ ...d, id: nuevoId("p") });
    return `${origen}/auth/confirm?demo=1`;
  }
  const admin = supabaseAdmin();
  const { data, error } = await admin.auth.admin.generateLink({ type: "invite", email: d.email, options: { data: { nombre: d.nombre } } });
  if (error?.message.includes("already")) throw new ErrorParaUsuario("Ya hay un usuario con ese email");
  if (error || !data.user) throw errorDeGuardado("crear el usuario", error ?? { message: "sin usuario" });
  const r = await admin.from("personas").insert({
    id: data.user.id,
    nombre: d.nombre,
    email: d.email,
    rol: d.rol,
    cliente_id: d.clienteId,
    puesto: d.puesto ?? null,
  });
  if (r.error) {
    await admin.auth.admin.deleteUser(data.user.id);
    throw errorDeGuardado("guardar la persona", r.error);
  }
  return enlace(origen, data.properties.hashed_token, "invite");
}

/** Enlace nuevo para entrar y elegir contraseña (sirve también si alguien se la olvidó). */
export async function enlaceDeAcceso(email: string, origen: string): Promise<string> {
  if (MODO_DEMO) return `${origen}/auth/confirm?demo=1`;
  const { data, error } = await supabaseAdmin().auth.admin.generateLink({ type: "recovery", email });
  if (error) throw errorDeGuardado("generar el enlace", error);
  return enlace(origen, data.properties.hashed_token, "recovery");
}

function enlace(origen: string, tokenHash: string, tipo: "invite" | "recovery") {
  const q = new URLSearchParams({ token_hash: tokenHash, type: tipo });
  return `${origen}/auth/confirm?${q.toString()}`;
}

type DatosProyecto = Omit<Proyecto, "id">;

export async function crearProyecto(d: DatosProyecto): Promise<string> {
  if (MODO_DEMO) {
    const p: Proyecto = { ...d, id: nuevoId("pr") };
    ejemplo.proyectos.push(p);
    return p.id;
  }
  const admin = supabaseAdmin();
  const fila = chequear(
    await admin
      .from("proyectos")
      .insert({
        cliente_id: d.clienteId,
        nombre: d.nombre,
        descripcion: d.descripcion,
        estado: d.estado,
        fecha_inicio: d.fechaInicio,
        fecha_fin: d.fechaFin,
        responsable_id: d.responsableId,
      })
      .select("id")
      .single<{ id: string }>(),
    "el proyecto",
  );
  const id = String(fila.id);
  await guardarEquipo(id, d.participanteIds, d.rolesEquipo);
  return id;
}

export async function actualizarProyecto(id: string, d: Omit<DatosProyecto, "clienteId">) {
  if (MODO_DEMO) {
    const p = ejemplo.proyectos.find((x) => x.id === id);
    if (p) Object.assign(p, d);
    return;
  }
  chequear(
    await supabaseAdmin()
      .from("proyectos")
      .update({
        nombre: d.nombre,
        descripcion: d.descripcion,
        estado: d.estado,
        fecha_inicio: d.fechaInicio,
        fecha_fin: d.fechaFin,
        responsable_id: d.responsableId,
      })
      .eq("id", id),
    "el proyecto",
  );
  await guardarEquipo(id, d.participanteIds, d.rolesEquipo);
}

/**
 * Guarda el equipo: primero agrega o actualiza a quienes quedan (con su rol en el proyecto) y después saca al resto.
 * Así, si algo falla a mitad de camino, nadie queda afuera del proyecto por error.
 */
async function guardarEquipo(proyectoId: string, personaIds: string[], roles: Record<string, string> = {}) {
  const admin = supabaseAdmin();
  const tabla = () => admin.from("proyecto_participantes");
  const filas = personaIds.map((persona_id) => ({ proyecto_id: proyectoId, persona_id, rol_en_proyecto: roles[persona_id] || null }));
  let sinRoles = false;
  if (filas.length) {
    let r = await tabla().upsert(filas, { onConflict: "proyecto_id,persona_id" });
    // Antes de la migración 0005 no existe la columna del rol: se guarda el equipo sin roles.
    if (r.error && faltaEsquema(r.error)) {
      sinRoles = true;
      r = await tabla().upsert(filas.map(({ proyecto_id, persona_id }) => ({ proyecto_id, persona_id })), {
        onConflict: "proyecto_id,persona_id",
        ignoreDuplicates: true,
      });
    }
    chequear(r, "el equipo");
  }
  let sacar = tabla().delete().eq("proyecto_id", proyectoId);
  if (personaIds.length) sacar = sacar.not("persona_id", "in", `(${personaIds.join(",")})`);
  chequear(await sacar, "el equipo");
  if (sinRoles && Object.values(roles).some(Boolean)) {
    throw new ErrorParaUsuario(`Se guardó el proyecto, pero no los roles del equipo. ${FALTA_MIGRACION}`);
  }
}

// ---------- Edición ----------

type CambiosTarea = Pick<Tarea, "titulo" | "responsableId" | "fechaLimite" | "visibilidad">;
type CambiosObjetivo = Pick<Objetivo, "titulo" | "descripcion" | "responsableId" | "fechaInicio" | "fechaLimite">;
type CambiosEvento = Pick<Evento, "tipo" | "titulo" | "fecha" | "resumen" | "visibilidad" | "participanteIds">;
type CambiosArchivo = Pick<Archivo, "nombre" | "url" | "tipo" | "categoria" | "estado" | "visibilidad">;
type CambiosIssue = Pick<Issue, "titulo" | "responsableId" | "visibilidad">;
type CambiosPersona = Pick<Persona, "nombre" | "email" | "rol" | "puesto">;

function enMemoria<T extends { id: string }>(lista: T[], id: string, cambios: Partial<T>) {
  const item = lista.find((x) => x.id === id);
  if (item) Object.assign(item, cambios);
}

export async function editarTarea(id: string, c: CambiosTarea) {
  if (MODO_DEMO) return enMemoria(ejemplo.tareas, id, c);
  const sb = await supabaseUsuario();
  chequear(
    await sb
      .from("tareas")
      .update({ titulo: c.titulo, responsable_id: c.responsableId, fecha_limite: c.fechaLimite, visibilidad: c.visibilidad })
      .eq("id", id),
    "la tarea",
  );
}

export async function editarObjetivo(id: string, c: CambiosObjetivo) {
  if (MODO_DEMO) return enMemoria(ejemplo.objetivos, id, c);
  const sb = await supabaseUsuario();
  chequear(
    await sb
      .from("objetivos")
      .update({
        titulo: c.titulo,
        descripcion: c.descripcion,
        responsable_id: c.responsableId,
        fecha_inicio: c.fechaInicio,
        fecha_limite: c.fechaLimite,
      })
      .eq("id", id),
    "el objetivo",
  );
}

export async function editarEvento(id: string, c: CambiosEvento) {
  if (MODO_DEMO) return enMemoria(ejemplo.eventos, id, c);
  const sb = await supabaseUsuario();
  chequear(
    await sb
      .from("eventos")
      .update({ tipo: c.tipo, titulo: c.titulo, fecha: c.fecha, resumen: c.resumen, visibilidad: c.visibilidad })
      .eq("id", id),
    "el registro",
  );
  chequear(await sb.from("evento_participantes").delete().eq("evento_id", id), "los participantes");
  if (c.participanteIds.length) {
    chequear(
      await sb.from("evento_participantes").insert(c.participanteIds.map((persona_id) => ({ evento_id: id, persona_id }))),
      "los participantes",
    );
  }
}

export async function editarArchivo(id: string, c: CambiosArchivo) {
  if (MODO_DEMO) return enMemoria(ejemplo.archivos, id, c);
  const sb = await supabaseUsuario();
  chequear(
    await sb
      .from("archivos")
      .update({ nombre: c.nombre, url: c.url, tipo: c.tipo, categoria: c.categoria, estado: c.estado, visibilidad: c.visibilidad })
      .eq("id", id),
    "el enlace",
  );
}

export async function editarIssue(id: string, c: CambiosIssue) {
  if (MODO_DEMO) return enMemoria(ejemplo.issues, id, c);
  const sb = await supabaseUsuario();
  chequear(
    await sb.from("issues").update({ titulo: c.titulo, responsable_id: c.responsableId, visibilidad: c.visibilidad }).eq("id", id),
    "el issue",
  );
}

export async function editarCliente(id: string, c: Pick<Cliente, "nombre" | "rubro">) {
  if (MODO_DEMO) return enMemoria(ejemplo.clientes, id, c);
  chequear(await supabaseAdmin().from("clientes").update({ nombre: c.nombre, rubro: c.rubro || null }).eq("id", id), "el cliente");
}

/** Edita la persona y, si cambió el email, también el de su usuario para iniciar sesión. */
export async function editarPersona(id: string, emailAnterior: string, c: CambiosPersona) {
  if (MODO_DEMO) return enMemoria(ejemplo.personas, id, c);
  const admin = supabaseAdmin();
  if (c.email !== emailAnterior) {
    const { error } = await admin.auth.admin.updateUserById(id, { email: c.email, email_confirm: true });
    if (error?.message.includes("already")) throw new ErrorParaUsuario("Ya hay un usuario con ese email");
    if (error) throw errorDeGuardado("cambiar el email", error);
  }
  const r = await admin.from("personas").update({ nombre: c.nombre, email: c.email, rol: c.rol, puesto: c.puesto ?? null }).eq("id", id);
  if (r.error) throw errorDeGuardado("guardar la persona", r.error);
}

// ---------- Eliminación ----------

export type TipoEliminable =
  | "dato_persona"
  | "nota_persona"
  | "ausencia"
  | "tarea"
  | "objetivo"
  | "evento"
  | "archivo"
  | "issue"
  | "comentario"
  | "persona"
  | "cliente"
  | "proyecto";

const TABLA: Record<TipoEliminable, string> = {
  dato_persona: "persona_datos",
  nota_persona: "persona_notas",
  ausencia: "persona_ausencias",
  tarea: "tareas",
  objetivo: "objetivos",
  evento: "eventos",
  archivo: "archivos",
  issue: "issues",
  comentario: "comentarios",
  persona: "personas",
  cliente: "clientes",
  proyecto: "proyectos",
};

/**
 * Elimina un elemento. Lo que se borra en cadena lo define la base de datos
 * (por ejemplo, al borrar un objetivo se borran sus tareas).
 * Personas, clientes y proyectos van con la clave secreta; el resto, con la sesión del usuario (RLS).
 */
export async function eliminar(tipo: TipoEliminable, id: string) {
  if (MODO_DEMO) return eliminarEnMemoria(tipo, id);
  if (tipo === "persona") {
    // Borrar el usuario borra también su fila en "personas".
    const { error } = await supabaseAdmin().auth.admin.deleteUser(id);
    if (error) throw errorDeGuardado("dar de baja", error);
    return;
  }
  const sb = tipo === "cliente" || tipo === "proyecto" ? supabaseAdmin() : await supabaseUsuario();
  const r = await sb.from(TABLA[tipo]).delete().eq("id", id).select("id");
  if (r.error) throw errorDeGuardado("eliminar", r.error);
  if (!r.data?.length) throw new ErrorParaUsuario("No se pudo eliminar: no tenés permiso o ya no existe");
}

function eliminarEnMemoria(tipo: TipoEliminable, id: string) {
  const quitar = <T extends { id: string }>(lista: T[], filtro: (x: T) => boolean) => {
    for (let i = lista.length - 1; i >= 0; i--) if (filtro(lista[i])) lista.splice(i, 1);
  };
  switch (tipo) {
    case "dato_persona":
      return quitar(ejemplo.datosPersona, (d) => d.id === id);
    case "nota_persona":
      return quitar(ejemplo.notasPersona, (n) => n.id === id);
    case "ausencia":
      return quitar(ejemplo.ausencias, (a) => a.id === id);
    case "tarea":
      return quitar(ejemplo.tareas, (t) => t.id === id);
    case "objetivo":
      quitar(ejemplo.tareas, (t) => t.objetivoId === id);
      return quitar(ejemplo.objetivos, (o) => o.id === id);
    case "evento":
      for (const t of ejemplo.tareas) if (t.eventoId === id) t.eventoId = undefined;
      for (const a of ejemplo.archivos) if (a.eventoId === id) a.eventoId = undefined;
      return quitar(ejemplo.eventos, (e) => e.id === id);
    case "archivo":
      return quitar(ejemplo.archivos, (a) => a.id === id);
    case "issue":
      quitar(ejemplo.tareas, (t) => t.issueId === id);
      return quitar(ejemplo.issues, (i) => i.id === id);
    case "comentario":
      return quitar(ejemplo.comentarios, (c) => c.id === id);
    case "persona":
      for (const p of ejemplo.proyectos) p.participanteIds = p.participanteIds.filter((x) => x !== id);
      quitar(ejemplo.datosPersona, (d) => d.personaId === id);
      quitar(ejemplo.notasPersona, (n) => n.personaId === id);
      quitar(ejemplo.ausencias, (a) => a.personaId === id);
      return quitar(ejemplo.personas, (p) => p.id === id);
    case "cliente":
      return quitar(ejemplo.clientes, (c) => c.id === id);
    case "proyecto": {
      const objetivos = new Set(ejemplo.objetivos.filter((o) => o.proyectoId === id).map((o) => o.id));
      quitar(ejemplo.tareas, (t) => t.proyectoId === id);
      quitar(ejemplo.objetivos, (o) => objetivos.has(o.id));
      quitar(ejemplo.eventos, (e) => e.proyectoId === id);
      quitar(ejemplo.issues, (i) => i.proyectoId === id);
      quitar(ejemplo.archivos, (a) => a.proyectoId === id);
      return quitar(ejemplo.proyectos, (p) => p.id === id);
    }
  }
}

/** Avatar de la propia persona (emoji y color). Va con la clave secreta: la acción ya verificó que es uno mismo. */
export async function editarPerfil(id: string, c: Pick<Persona, "emoji" | "color">) {
  if (MODO_DEMO) return enMemoria(ejemplo.personas, id, c);
  const r = await supabaseAdmin().from("personas").update({ emoji: c.emoji ?? null, color: c.color ?? null }).eq("id", id);
  if (r.error) {
    if (r.error.message.includes("column")) throw new ErrorParaUsuario("Falta actualizar la base de datos: corré la migración 0003_avatar.sql en Supabase.");
    throw errorDeGuardado("guardar tu perfil", r.error);
  }
}

// ---------- Ficha de cada persona ----------
// Van con la sesión de la persona: la base solo deja que cada uno cambie su propia ficha
// y que solo el equipo BIORG escriba notas internas.

type CambiosDato = Pick<DatoPersona, "tipo" | "etiqueta" | "valor" | "visibilidad">;

export async function crearDatoPersona(personaId: string, c: CambiosDato): Promise<string> {
  if (MODO_DEMO) {
    const d: DatoPersona = { ...c, id: nuevoId("dp"), personaId, fecha: new Date().toISOString().slice(0, 10) };
    ejemplo.datosPersona.push(d);
    return d.id;
  }
  const sb = await supabaseUsuario();
  const fila = chequear(
    await sb
      .from("persona_datos")
      .insert({ persona_id: personaId, tipo: c.tipo, etiqueta: c.etiqueta, valor: c.valor, visibilidad: c.visibilidad })
      .select("id")
      .single<{ id: string }>(),
    "el dato",
  );
  return String(fila.id);
}

export async function editarDatoPersona(id: string, c: CambiosDato) {
  if (MODO_DEMO) return enMemoria(ejemplo.datosPersona, id, c);
  const sb = await supabaseUsuario();
  const r = chequear(
    await sb
      .from("persona_datos")
      .update({ tipo: c.tipo, etiqueta: c.etiqueta, valor: c.valor, visibilidad: c.visibilidad })
      .eq("id", id)
      .select("id"),
    "el dato",
  );
  if (!r?.length) throw new ErrorParaUsuario("Solo podés cambiar los datos de tu propia ficha");
}

export async function crearNotaPersona(d: Omit<NotaPersona, "id">) {
  if (MODO_DEMO) {
    ejemplo.notasPersona.push({ ...d, id: nuevoId("np") });
    return;
  }
  const sb = await supabaseUsuario();
  chequear(await sb.from("persona_notas").insert({ persona_id: d.personaId, autor_id: d.autorId, texto: d.texto }), "la nota");
}

export async function crearAusencia(d: Omit<Ausencia, "id">) {
  if (MODO_DEMO) {
    ejemplo.ausencias.push({ ...d, id: nuevoId("au") });
    return;
  }
  const sb = await supabaseUsuario();
  chequear(
    await sb.from("persona_ausencias").insert({
      persona_id: d.personaId,
      desde: d.desde,
      hasta: d.hasta,
      motivo: d.motivo,
      visibilidad: d.visibilidad,
    }),
    "la ausencia",
  );
}

// ---------- Seguridad ----------

/** Deja constancia de una acción sensible (quién la hizo, qué y sobre quién). Nunca frena la acción si falla. */
export async function registrarAuditoria(personaId: string, accion: string, detalle: Record<string, unknown> = {}) {
  if (MODO_DEMO) return;
  const r = await supabaseAdmin().from("auditoria").insert({ persona_id: personaId, accion, detalle });
  if (r.error) console.error("No se pudo registrar en auditoría:", r.error);
}

/** ¿La persona ya entró alguna vez? (si no, su enlace es una invitación pendiente) */
export async function yaInicioSesion(personaId: string): Promise<boolean> {
  if (MODO_DEMO) return false;
  const { data, error } = await supabaseAdmin().auth.admin.getUserById(personaId);
  if (error) throw errorDeGuardado("consultar el usuario", error);
  return !!data.user?.last_sign_in_at;
}
