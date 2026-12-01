// Horarios de reunión y calendarios conectados: reglas que usan tanto el servidor como el navegador.
// Toda la plataforma trabaja con la hora de Argentina (UTC−3, sin horario de verano).

export const ZONA_HORARIA = "America/Argentina/Buenos_Aires";
const DESFASE_MS = 3 * 60 * 60 * 1000; // Argentina = UTC−3

/** Días en que la persona toma reuniones (0 = domingo … 6 = sábado) y su franja horaria ("HH:MM"). */
export type Horario = { dias: number[]; desde: string; hasta: string };

export const HORARIO_POR_DEFECTO: Horario = { dias: [1, 2, 3, 4, 5], desde: "09:00", hasta: "18:00" };

export const DIAS_SEMANA = [
  { n: 1, corto: "Lun", largo: "lunes" },
  { n: 2, corto: "Mar", largo: "martes" },
  { n: 3, corto: "Mié", largo: "miércoles" },
  { n: 4, corto: "Jue", largo: "jueves" },
  { n: 5, corto: "Vie", largo: "viernes" },
  { n: 6, corto: "Sáb", largo: "sábado" },
  { n: 0, corto: "Dom", largo: "domingo" },
];

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export const horarioValido = (h: Horario) =>
  h.dias.length > 0 && h.dias.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) && HORA.test(h.desde) && HORA.test(h.hasta) && h.desde < h.hasta;

/** Lee el horario guardado en la ficha (texto JSON). Si no es válido, devuelve undefined. */
export function leerHorario(valor: string | undefined): Horario | undefined {
  if (!valor) return undefined;
  try {
    const h = JSON.parse(valor) as Horario;
    const limpio = { dias: [...new Set(h.dias)].sort(), desde: String(h.desde), hasta: String(h.hasta) };
    return horarioValido(limpio) ? limpio : undefined;
  } catch {
    return undefined;
  }
}

const horaCorta = (hhmm: string) => (hhmm.endsWith(":00") ? String(Number(hhmm.slice(0, 2))) : hhmm.replace(/^0/, ""));

/** "Lunes a viernes, de 9 a 18 h" o "Lun, mié y vie, de 9:30 a 13 h". */
export function textoHorario(h: Horario): string {
  const orden = DIAS_SEMANA.filter((d) => h.dias.includes(d.n));
  const indices = orden.map((d) => DIAS_SEMANA.indexOf(d));
  const seguidos = indices.every((v, i) => i === 0 || v === indices[i - 1] + 1);
  let dias: string;
  if (orden.length === 1) dias = orden[0].largo;
  else if (seguidos && orden.length > 2) dias = `${orden[0].largo} a ${orden[orden.length - 1].largo}`;
  else dias = orden.map((d) => d.corto.toLowerCase()).join(", ").replace(/, ([^,]*)$/, " y $1");
  return `${dias.charAt(0).toUpperCase()}${dias.slice(1)}, de ${horaCorta(h.desde)} a ${horaCorta(h.hasta)} h`;
}

// ---------- Opciones de "Buscar horario" ----------

export const DURACIONES = [
  { min: 30, texto: "30 minutos" },
  { min: 45, texto: "45 minutos" },
  { min: 60, texto: "1 hora" },
  { min: 90, texto: "1 hora y media" },
  { min: 120, texto: "2 horas" },
];

export const RANGOS = [
  { dias: 7, texto: "La próxima semana" },
  { dias: 14, texto: "Las próximas 2 semanas" },
  { dias: 21, texto: "Las próximas 3 semanas" },
];

// ---------- Fechas y horas en hora de Argentina ----------

/** Fecha (AAAA-MM-DD) y hora (HH:MM) de Argentina → instante en milisegundos. */
export function instante(fecha: string, hhmm: string): number {
  const [a, m, d] = fecha.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  return Date.UTC(a, m - 1, d, h, mi) + DESFASE_MS;
}

/** Instante → "HH:MM" en Argentina. */
export const horaLocal = (ms: number) => new Date(ms - DESFASE_MS).toISOString().slice(11, 16);

/** Instante → "AAAA-MM-DD" en Argentina. */
export const fechaLocal = (ms: number) => new Date(ms - DESFASE_MS).toISOString().slice(0, 10);

/** Día de la semana de una fecha (0 = domingo). */
export const diaDeSemana = (fecha: string) => new Date(fecha + "T12:00:00Z").getUTCDay();

export function sumarDias(fecha: string, n: number): string {
  const d = new Date(fecha + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// ---------- Calendarios conectados ----------

/**
 * Sitios desde los que se aceptan calendarios. La plataforma descarga esas direcciones desde el servidor,
 * así que no se acepta cualquier sitio (evita que se use para pedir direcciones internas).
 */
const SITIOS_CALENDARIO = ["calendar.google.com", "outlook.office365.com", "outlook.office.com", "outlook.live.com", "icloud.com"];

/** Normaliza la dirección de un calendario (acepta webcal://) y verifica que sea de un sitio permitido. */
export function normalizarCalendario(url: string): string | null {
  try {
    const u = new URL(url.trim().replace(/^webcals?:\/\//i, "https://"));
    if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
    const sitio = u.hostname.toLowerCase();
    if (!SITIOS_CALENDARIO.some((s) => sitio === s || sitio.endsWith("." + s))) return null;
    return u.toString();
  } catch {
    return null;
  }
}
