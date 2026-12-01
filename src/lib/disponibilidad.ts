import "server-only";

// Buscar horario: junta los calendarios conectados de cada persona (solo disponible/ocupado),
// su horario de reuniones y sus ausencias, y calcula los huecos en que todos están libres.
//
// Las direcciones de los calendarios no las ve nadie más que su dueño (RLS). Para calcular los huecos
// se leen con la clave secreta, y solo después de que la página o la acción verificó que quien busca
// puede ver a esas personas. Nunca se devuelven las direcciones ni el detalle de los eventos.

import ICAL from "ical.js";
import * as ejemplo from "./datos-ejemplo";
import { MODO_DEMO } from "./supabase/config";
import { supabaseAdmin } from "./supabase/servidor";
import {
  HORARIO_POR_DEFECTO,
  diaDeSemana,
  fechaLocal,
  instante,
  leerHorario,
  normalizarCalendario,
  sumarDias,
  type Horario,
} from "./horario";
import type { Persona } from "./types";

type Intervalo = { desde: number; hasta: number };

type Agenda = {
  calendarios: { etiqueta: string; url: string }[];
  horario?: Horario;
  ausencias: { desde: string; hasta: string }[];
};

// ---------- Datos de agenda de cada persona ----------

async function leerAgendas(personaIds: string[], desdeFecha: string): Promise<Map<string, Agenda>> {
  const agendas = new Map<string, Agenda>(personaIds.map((id) => [id, { calendarios: [], ausencias: [] }]));
  let datos: { persona_id: string; tipo: string; etiqueta: string; valor: string }[];
  let ausencias: { persona_id: string; desde: string; hasta: string }[];

  if (MODO_DEMO) {
    datos = ejemplo.datosPersona
      .filter((d) => personaIds.includes(d.personaId) && (d.tipo === "calendario" || d.tipo === "horario"))
      .map((d) => ({ persona_id: d.personaId, tipo: d.tipo, etiqueta: d.etiqueta, valor: d.valor }));
    ausencias = ejemplo.ausencias
      .filter((a) => personaIds.includes(a.personaId) && a.hasta >= desdeFecha)
      .map((a) => ({ persona_id: a.personaId, desde: a.desde, hasta: a.hasta }));
  } else {
    const admin = supabaseAdmin();
    const [d, a] = await Promise.all([
      admin.from("persona_datos").select("persona_id, tipo, etiqueta, valor").in("persona_id", personaIds).in("tipo", ["calendario", "horario"]),
      admin.from("persona_ausencias").select("persona_id, desde, hasta").in("persona_id", personaIds).gte("hasta", desdeFecha),
    ]);
    if (d.error) console.error("No se pudieron leer los calendarios:", d.error);
    if (a.error) console.error("No se pudieron leer las ausencias:", a.error);
    datos = d.data ?? [];
    ausencias = a.data ?? [];
  }

  for (const f of datos) {
    const ag = agendas.get(f.persona_id);
    if (!ag) continue;
    if (f.tipo === "horario") ag.horario = leerHorario(f.valor);
    else ag.calendarios.push({ etiqueta: f.etiqueta, url: f.valor });
  }
  for (const f of ausencias) agendas.get(f.persona_id)?.ausencias.push({ desde: f.desde, hasta: f.hasta });
  return agendas;
}

// ---------- Leer un calendario (formato iCal) ----------

const cache = new Map<string, { hora: number; texto: string }>();
const DURACION_CACHE = 5 * 60 * 1000;

/** Error que se puede mostrar tal cual a la persona. */
export class ErrorCalendario extends Error {}

async function descargar(url: string): Promise<string> {
  const guardado = cache.get(url);
  if (guardado && Date.now() - guardado.hora < DURACION_CACHE) return guardado.texto;
  const segura = normalizarCalendario(url);
  if (!segura) throw new ErrorCalendario("La dirección no es de un calendario de Google, Outlook o iCloud.");
  let r: Response;
  try {
    r = await fetch(segura, { signal: AbortSignal.timeout(8000), headers: { accept: "text/calendar" }, cache: "no-store" });
  } catch {
    throw new ErrorCalendario("El calendario no respondió. Probá de nuevo en un rato.");
  }
  if (r.redirected && !normalizarCalendario(r.url)) throw new ErrorCalendario("El calendario redirige a un sitio no permitido.");
  if (r.status === 404 || r.status === 403 || r.status === 401) {
    throw new ErrorCalendario("El calendario no está compartido públicamente (revisá que esté en “disponible/ocupado” y que sea la dirección pública).");
  }
  if (!r.ok) throw new ErrorCalendario("No se pudo leer el calendario. Probá de nuevo en un rato.");
  const texto = await r.text();
  if (texto.length > 5_000_000) throw new ErrorCalendario("El calendario es demasiado grande.");
  if (!texto.includes("BEGIN:VCALENDAR")) throw new ErrorCalendario("Esa dirección no es un calendario en formato iCal.");
  cache.set(url, { hora: Date.now(), texto });
  return texto;
}

/** Horarios ocupados de un calendario iCal entre dos instantes (incluye reuniones que se repiten). */
export function ocupadosDeIcal(texto: string, desde: number, hasta: number): Intervalo[] {
  const cal = new ICAL.Component(ICAL.parse(texto));
  for (const tz of cal.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(tz);

  // Un evento que se repite viene con sus excepciones (misma UID, con RECURRENCE-ID).
  const porUid = new Map<string, ICAL.Component[]>();
  for (const v of cal.getAllSubcomponents("vevent")) {
    const uid = String(v.getFirstPropertyValue("uid") ?? Math.random());
    porUid.set(uid, [...(porUid.get(uid) ?? []), v]);
  }

  // Los eventos de todo el día se toman como el día entero en Argentina.
  const ms = (t: ICAL.Time) => (t.isDate ? instante(`${t.year}-${String(t.month).padStart(2, "0")}-${String(t.day).padStart(2, "0")}`, "00:00") : t.toJSDate().getTime());
  // Lo marcado como "libre" (TRANSP:TRANSPARENT) o cancelado no ocupa.
  const ocupa = (c: ICAL.Component) =>
    String(c.getFirstPropertyValue("transp") ?? "").toUpperCase() !== "TRANSPARENT" &&
    String(c.getFirstPropertyValue("status") ?? "").toUpperCase() !== "CANCELLED";

  const ocupados: Intervalo[] = [];
  for (const lista of porUid.values()) {
    const maestro = lista.find((v) => !v.hasProperty("recurrence-id")) ?? lista[0];
    const evento = new ICAL.Event(maestro);
    for (const ex of lista) if (ex !== maestro && ex.hasProperty("recurrence-id")) evento.relateException(ex);
    if (!evento.startDate) continue;

    if (evento.isRecurring()) {
      const it = evento.iterator();
      for (let n = it.next(), vueltas = 0; n && vueltas < 5000; n = it.next(), vueltas++) {
        const d = evento.getOccurrenceDetails(n);
        const a = ms(d.startDate);
        if (a >= hasta) break;
        const b = d.endDate ? ms(d.endDate) : a;
        if (b > desde && ocupa(d.item.component)) ocupados.push({ desde: a, hasta: b });
      }
    } else if (ocupa(maestro)) {
      const a = ms(evento.startDate);
      const b = evento.endDate ? ms(evento.endDate) : a;
      if (a < hasta && b > desde) ocupados.push({ desde: a, hasta: b });
    }
  }
  return ocupados;
}

/** En la demo no se descargan calendarios: se generan ocupados de ejemplo, siempre iguales para cada dirección. */
function ocupadosDemo(url: string, desdeFecha: string, dias: number): Intervalo[] {
  const hash = (t: string) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const r: Intervalo[] = [];
  for (let i = 0; i < dias; i++) {
    const fecha = sumarDias(desdeFecha, i);
    if (diaDeSemana(fecha) === 0 || diaDeSemana(fecha) === 6) continue;
    const h = hash(url + fecha);
    for (let k = 0; k < 1 + (h % 2); k++) {
      const inicio = 9 + ((h >> (3 + k * 5)) % 8);
      const largo = (h >> (8 + k)) % 2 ? 90 : 60;
      const desde = instante(fecha, `${String(inicio).padStart(2, "0")}:00`);
      r.push({ desde, hasta: desde + largo * 60000 });
    }
  }
  return r;
}

/** Prueba que una dirección se pueda leer (al conectarla desde la ficha). */
export async function probarCalendario(url: string): Promise<void> {
  if (MODO_DEMO) return;
  const texto = await descargar(url);
  try {
    ocupadosDeIcal(texto, Date.now(), Date.now() + 86400000);
  } catch {
    throw new ErrorCalendario("No se pudo interpretar el calendario. Revisá que sea la dirección en formato iCal.");
  }
}

// ---------- Buscar huecos ----------

const PASO = 15 * 60 * 1000; // se revisa de a 15 minutos
const DIA_DESDE = "06:00";
const DIA_HASTA = "22:00";

export type EstadoPersona = {
  id: string;
  nombre: string;
  email: string;
  calendarios: number;
  /** Calendarios que no se pudieron leer (con el motivo). */
  errores: { etiqueta: string; motivo: string }[];
  horario: Horario;
  /** No cargó su horario: se usa el de lunes a viernes de 9 a 18. */
  horarioPorDefecto: boolean;
  /** Días del rango en que está ausente. */
  diasAusente: number;
};

export type Ventana = { dia: string; desde: number; hasta: number };

export type ResultadoHorario = {
  personas: EstadoPersona[];
  /** Huecos en que están todos libres. */
  ventanas: Ventana[];
  /** Huecos en que falta una sola persona (solo con 3 personas o más). */
  casi: (Ventana & { faltaId: string })[];
};

/**
 * Busca los huecos en común. "personas" ya tiene que venir validado por quien llama
 * (que el usuario las puede ver). duracion en minutos; dias = cuántos días revisar desde "desdeFecha".
 */
export async function buscarHorario(personas: Persona[], desdeFecha: string, dias: number, duracion: number): Promise<ResultadoHorario> {
  const inicioRango = instante(desdeFecha, "00:00");
  const finRango = instante(sumarDias(desdeFecha, dias), "00:00");
  const agendas = await leerAgendas(personas.map((p) => p.id), desdeFecha);

  // Ocupados de cada persona: todos sus calendarios juntos.
  const estados: EstadoPersona[] = [];
  const ocupados = new Map<string, Intervalo[]>();
  await Promise.all(
    personas.map(async (p) => {
      const ag = agendas.get(p.id)!;
      const errores: EstadoPersona["errores"] = [];
      const listas = await Promise.all(
        ag.calendarios.map(async (c) => {
          if (MODO_DEMO) return ocupadosDemo(c.url, desdeFecha, dias);
          try {
            return ocupadosDeIcal(await descargar(c.url), inicioRango, finRango);
          } catch (e) {
            if (!(e instanceof ErrorCalendario)) console.error("Calendario ilegible:", e);
            errores.push({ etiqueta: c.etiqueta || "Calendario", motivo: e instanceof ErrorCalendario ? e.message : "No se pudo interpretar." });
            return [];
          }
        }),
      );
      // Las ausencias cargadas en la plataforma ocupan el día entero.
      const ausente = ag.ausencias.map((a) => ({ desde: instante(a.desde, "00:00"), hasta: instante(sumarDias(a.hasta, 1), "00:00") }));
      ocupados.set(p.id, [...listas.flat(), ...ausente]);
      let diasAusente = 0;
      for (let i = 0; i < dias; i++) {
        const f = sumarDias(desdeFecha, i);
        if (ag.ausencias.some((a) => a.desde <= f && a.hasta >= f)) diasAusente++;
      }
      estados.push({
        id: p.id,
        nombre: p.nombre,
        email: p.email,
        calendarios: ag.calendarios.length,
        errores,
        horario: ag.horario ?? HORARIO_POR_DEFECTO,
        horarioPorDefecto: !ag.horario,
        diasAusente,
      });
    }),
  );
  estados.sort((a, b) => personas.findIndex((p) => p.id === a.id) - personas.findIndex((p) => p.id === b.id));

  // ¿La persona está libre en el tramo [t, t + PASO)?
  const ahora = Date.now() + 30 * 60 * 1000;
  const libre = (e: EstadoPersona, fecha: string, t: number) =>
    t >= ahora &&
    e.horario.dias.includes(diaDeSemana(fecha)) &&
    t >= instante(fecha, e.horario.desde) &&
    t + PASO <= instante(fecha, e.horario.hasta) &&
    !ocupados.get(e.id)!.some((o) => o.desde < t + PASO && o.hasta > t);

  const largoMinimo = duracion * 60 * 1000;
  const ventanas: Ventana[] = [];
  const casi: ResultadoHorario["casi"] = [];
  for (let i = 0; i < dias; i++) {
    const fecha = sumarDias(desdeFecha, i);
    const tramos: number[] = [];
    for (let t = instante(fecha, DIA_DESDE); t < instante(fecha, DIA_HASTA); t += PASO) tramos.push(t);
    const libres = new Map(estados.map((e) => [e.id, tramos.map((t) => libre(e, fecha, t))]));

    // Junta tramos seguidos que cumplen la condición y se queda con los que alcanzan para la reunión.
    const juntar = (cumple: (k: number) => boolean, agregar: (v: Ventana) => void) => {
      let inicio = -1;
      for (let k = 0; k <= tramos.length; k++) {
        if (k < tramos.length && cumple(k)) {
          if (inicio < 0) inicio = k;
        } else if (inicio >= 0) {
          const desde = tramos[inicio];
          const hasta = tramos[k - 1] + PASO;
          if (hasta - desde >= largoMinimo) agregar({ dia: fecha, desde, hasta });
          inicio = -1;
        }
      }
    };
    juntar((k) => estados.every((e) => libres.get(e.id)![k]), (v) => ventanas.push(v));
    if (estados.length >= 3) {
      for (const falta of estados) {
        juntar(
          (k) => !libres.get(falta.id)![k] && estados.every((e) => e.id === falta.id || libres.get(e.id)![k]),
          (v) => casi.push({ ...v, faltaId: falta.id }),
        );
      }
    }
  }
  return { personas: estados, ventanas, casi: casi.sort((a, b) => a.desde - b.desde) };
}

/** Fecha de hoy en Argentina. */
export const hoyArgentina = () => fechaLocal(Date.now());
