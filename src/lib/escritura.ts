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
import type {
  Archivo,
  Cliente,
  Comentario,
  EstadoTarea,
  Evento,
  Issue,
  Objetivo,
  Persona,
  Proyecto,
  Tarea,
} from "./types";

const nuevoId = (prefijo: string) => `${prefijo}-${crypto.randomUUID().slice(0, 8)}`;

function chequear<T>(r: { data: T | null; error: { message: string } | null }, que: string): T {
  if (r.error) throw new Error(`No se pudo guardar ${que}: ${r.error.message}`);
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

export async function crearArchivo(d: Omit<Archivo, "id" | "subidoPorId" | "fecha"> & { subidoPorId: string; fecha: string }) {
  if (MODO_DEMO) {
    ejemplo.archivos.push({ ...d, id: nuevoId("a") });
    return;
  }
  const sb = await supabaseUsuario();
  chequear(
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
    }),
    "el enlace",
  );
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
  if (error || !data.user) throw new Error(error?.message.includes("already") ? "Ya hay un usuario con ese email" : `No se pudo crear el usuario: ${error?.message}`);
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
    throw new Error(`No se pudo guardar la persona: ${r.error.message}`);
  }
  return enlace(origen, data.properties.hashed_token, "invite");
}

/** Enlace nuevo para entrar y elegir contraseña (sirve también si alguien se la olvidó). */
export async function enlaceDeAcceso(email: string, origen: string): Promise<string> {
  if (MODO_DEMO) return `${origen}/auth/confirm?demo=1`;
  const { data, error } = await supabaseAdmin().auth.admin.generateLink({ type: "recovery", email });
  if (error) throw new Error(`No se pudo generar el enlace: ${error.message}`);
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
  await guardarEquipo(id, d.participanteIds);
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
  await guardarEquipo(id, d.participanteIds);
}

async function guardarEquipo(proyectoId: string, personaIds: string[]) {
  const admin = supabaseAdmin();
  chequear(await admin.from("proyecto_participantes").delete().eq("proyecto_id", proyectoId), "el equipo");
  if (personaIds.length) {
    chequear(
      await admin.from("proyecto_participantes").insert(personaIds.map((persona_id) => ({ proyecto_id: proyectoId, persona_id }))),
      "el equipo",
    );
  }
}
