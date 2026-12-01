import "server-only";

// Lectura de todas las tablas desde Supabase y conversión al formato de la app (src/lib/types.ts).
// La base de datos devuelve solo las filas que la persona puede ver (RLS).

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Tablas } from "../datos";
import type {
  Archivo,
  Ausencia,
  Cliente,
  Comentario,
  DatoPersona,
  Evento,
  Issue,
  NotaPersona,
  Objetivo,
  Persona,
  Proyecto,
  Tarea,
} from "../types";

type Fila = Record<string, unknown>;

const txt = (v: unknown) => (v == null ? "" : String(v));
const opc = (v: unknown) => (v == null || v === "" ? undefined : String(v));

// Supabase devuelve como máximo 1000 filas por consulta: se lee en páginas para no perder datos sin aviso.
const PAGINA = 1000;
const ORDEN: Record<string, string[]> = {
  proyecto_participantes: ["proyecto_id", "persona_id"],
  evento_participantes: ["evento_id", "persona_id"],
};

// Tablas que agrega una migración nueva: si todavía no se corrió, la app sigue andando sin esos datos.
const NUEVAS: Record<string, string> = {
  persona_datos: "0005_fichas_personas.sql",
  persona_notas: "0005_fichas_personas.sql",
  persona_ausencias: "0005_fichas_personas.sql",
};

/** ¿El error es porque la tabla no existe? (42P01 en Postgres, PGRST205 en la API de Supabase) */
const faltaTabla = (e: { code?: string }) => e.code === "42P01" || e.code === "PGRST205";

async function todas(sb: SupabaseClient, tabla: string): Promise<Fila[]> {
  const filas: Fila[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    let q = sb.from(tabla).select("*");
    for (const col of ORDEN[tabla] ?? ["id"]) q = q.order(col);
    const { data, error } = await q.range(desde, desde + PAGINA - 1);
    if (error && NUEVAS[tabla] && faltaTabla(error)) {
      console.warn(`Falta la tabla "${tabla}": corré la migración ${NUEVAS[tabla]} en Supabase.`);
      return [];
    }
    if (error) throw new Error(`No se pudo leer "${tabla}": ${error.message}`);
    filas.push(...((data ?? []) as Fila[]));
    if (!data || data.length < PAGINA) return filas;
  }
}

function agrupar(filas: Fila[], clave: string, valor: string): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const f of filas) {
    const k = txt(f[clave]);
    m.set(k, [...(m.get(k) ?? []), txt(f[valor])]);
  }
  return m;
}

export async function cargarTablas(sb: SupabaseClient): Promise<Tablas> {
  const [
    personas,
    clientes,
    proyectos,
    equipo,
    objetivos,
    tareas,
    eventos,
    asistentes,
    issues,
    archivos,
    comentarios,
    datosPersona,
    notasPersona,
    ausencias,
  ] = await Promise.all(
    [
      "personas",
      "clientes",
      "proyectos",
      "proyecto_participantes",
      "objetivos",
      "tareas",
      "eventos",
      "evento_participantes",
      "issues",
      "archivos",
      "comentarios",
      "persona_datos",
      "persona_notas",
      "persona_ausencias",
    ].map((t) => todas(sb, t)),
  );

  const equipoDe = agrupar(equipo, "proyecto_id", "persona_id");
  const rolesDe = new Map<string, Record<string, string>>();
  for (const f of equipo) {
    if (!f.rol_en_proyecto) continue;
    const pr = txt(f.proyecto_id);
    rolesDe.set(pr, { ...rolesDe.get(pr), [txt(f.persona_id)]: txt(f.rol_en_proyecto) });
  }
  const asistentesDe = agrupar(asistentes, "evento_id", "persona_id");

  return {
    personas: personas.map(
      (f): Persona => ({
        id: txt(f.id),
        nombre: txt(f.nombre),
        email: txt(f.email),
        rol: f.rol as Persona["rol"],
        clienteId: opc(f.cliente_id) ?? null,
        puesto: opc(f.puesto),
        emoji: opc(f.emoji),
        color: opc(f.color) as Persona["color"],
      }),
    ),
    clientes: clientes.map((f): Cliente => ({ id: txt(f.id), nombre: txt(f.nombre), rubro: txt(f.rubro) })),
    proyectos: proyectos.map(
      (f): Proyecto => ({
        id: txt(f.id),
        clienteId: txt(f.cliente_id),
        nombre: txt(f.nombre),
        descripcion: txt(f.descripcion),
        estado: f.estado as Proyecto["estado"],
        fechaInicio: txt(f.fecha_inicio),
        fechaFin: txt(f.fecha_fin),
        responsableId: txt(f.responsable_id),
        participanteIds: equipoDe.get(txt(f.id)) ?? [],
        rolesEquipo: rolesDe.get(txt(f.id)) ?? {},
      }),
    ),
    objetivos: objetivos.map(
      (f): Objetivo => ({
        id: txt(f.id),
        proyectoId: txt(f.proyecto_id),
        titulo: txt(f.titulo),
        descripcion: txt(f.descripcion),
        responsableId: txt(f.responsable_id),
        fechaInicio: txt(f.fecha_inicio),
        fechaLimite: txt(f.fecha_limite),
      }),
    ),
    tareas: tareas.map(
      (f): Tarea => ({
        id: txt(f.id),
        proyectoId: txt(f.proyecto_id),
        titulo: txt(f.titulo),
        responsableId: txt(f.responsable_id),
        fechaLimite: txt(f.fecha_limite),
        estado: f.estado as Tarea["estado"],
        visibilidad: f.visibilidad as Tarea["visibilidad"],
        objetivoId: opc(f.objetivo_id),
        issueId: opc(f.issue_id),
        eventoId: opc(f.evento_id),
      }),
    ),
    eventos: eventos.map(
      (f): Evento => ({
        id: txt(f.id),
        proyectoId: txt(f.proyecto_id),
        tipo: f.tipo as Evento["tipo"],
        titulo: txt(f.titulo),
        fecha: txt(f.fecha),
        participanteIds: asistentesDe.get(txt(f.id)) ?? [],
        resumen: txt(f.resumen),
        visibilidad: f.visibilidad as Evento["visibilidad"],
      }),
    ),
    issues: issues.map(
      (f): Issue => ({
        id: txt(f.id),
        proyectoId: txt(f.proyecto_id),
        titulo: txt(f.titulo),
        estado: f.estado as Issue["estado"],
        responsableId: txt(f.responsable_id),
        fecha: txt(f.fecha),
        visibilidad: f.visibilidad as Issue["visibilidad"],
        objetivoId: opc(f.objetivo_id),
        tareaBloqueadaId: opc(f.tarea_bloqueada_id),
        definicion: {
          esperado: txt(f.def_esperado),
          real: txt(f.def_real),
          donde: txt(f.def_donde),
          cuando: txt(f.def_cuando),
          magnitud: txt(f.def_magnitud),
          origen: (opc(f.def_origen) ?? "") as Issue["definicion"]["origen"],
        },
        porques: Array.isArray(f.porques) ? f.porques.map(String) : [],
        causaRaiz: txt(f.causa_raiz),
      }),
    ),
    archivos: archivos.map(
      (f): Archivo => ({
        id: txt(f.id),
        proyectoId: txt(f.proyecto_id),
        nombre: txt(f.nombre),
        url: txt(f.url),
        tipo: f.tipo as Archivo["tipo"],
        subidoPorId: txt(f.subido_por),
        fecha: txt(f.creado_en).slice(0, 10),
        categoria: f.categoria as Archivo["categoria"],
        visibilidad: f.visibilidad as Archivo["visibilidad"],
        estado: f.estado as Archivo["estado"],
        objetivoId: opc(f.objetivo_id),
        eventoId: opc(f.evento_id),
        issueId: opc(f.issue_id),
      }),
    ),
    comentarios: comentarios.map(
      (f): Comentario => ({
        id: txt(f.id),
        entidad: f.entidad as Comentario["entidad"],
        entidadId: txt(f.entidad_id),
        autorId: txt(f.autor_id),
        texto: txt(f.texto),
        fecha: txt(f.creado_en),
        visibilidad: f.visibilidad as Comentario["visibilidad"],
      }),
    ),
    datosPersona: datosPersona.map(
      (f): DatoPersona => ({
        id: txt(f.id),
        personaId: txt(f.persona_id),
        tipo: f.tipo as DatoPersona["tipo"],
        etiqueta: txt(f.etiqueta),
        valor: txt(f.valor),
        visibilidad: f.visibilidad as DatoPersona["visibilidad"],
        fecha: txt(f.creado_en).slice(0, 10),
      }),
    ),
    notasPersona: notasPersona.map(
      (f): NotaPersona => ({
        id: txt(f.id),
        personaId: txt(f.persona_id),
        autorId: txt(f.autor_id),
        texto: txt(f.texto),
        fecha: txt(f.creado_en),
      }),
    ),
    ausencias: ausencias.map(
      (f): Ausencia => ({
        id: txt(f.id),
        personaId: txt(f.persona_id),
        desde: txt(f.desde),
        hasta: txt(f.hasta),
        motivo: txt(f.motivo),
        visibilidad: f.visibilidad as Ausencia["visibilidad"],
      }),
    ),
  };
}
