// Modelo de datos de la plataforma.
// Refleja las tablas definidas en supabase/migrations/0001_esquema_inicial.sql.

export type Rol = "admin" | "consultor" | "directivo" | "integrante";

export const ROL_LABEL: Record<Rol, string> = {
  admin: "Administrador",
  consultor: "Consultor",
  directivo: "Directivo",
  integrante: "Integrante",
};

/** Equipo BIORG (admin, consultor) o gente del cliente (directivo, integrante). */
export const esBiorg = (p: { rol: Rol }) => p.rol === "admin" || p.rol === "consultor";

export type Persona = {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  /** Cliente al que pertenece. Vacío para el equipo de BIORG. */
  clienteId: string | null;
  puesto?: string;
  /** Avatar elegido por la persona: un emoji y un color de fondo. Sin emoji, se muestran sus iniciales. */
  emoji?: string;
  color?: ColorAvatar;
};

export const COLORES_AVATAR = ["verde", "azul", "celeste", "violeta", "rosa", "naranja", "amarillo", "gris"] as const;
export type ColorAvatar = (typeof COLORES_AVATAR)[number];

export type Cliente = {
  id: string;
  nombre: string;
  rubro: string;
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
  /** Equipo del proyecto: personas de BIORG y del cliente que participan. */
  participanteIds: string[];
  /** Rol de cada integrante en este proyecto (opcional), por id de persona. Ej.: "Consultor líder". */
  rolesEquipo?: Record<string, string>;
};

/**
 * Lo "interno" solo lo ve el equipo BIORG del proyecto.
 * Lo "compartido" también lo ve la gente del cliente.
 */
export type Visibilidad = "interno" | "compartido";

export const VISIBILIDAD_LABEL: Record<Visibilidad, string> = {
  interno: "Interno",
  compartido: "Compartido con el cliente",
};

export type Objetivo = {
  id: string;
  proyectoId: string;
  titulo: string;
  descripcion: string;
  responsableId: string;
  fechaInicio: string;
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
  proyectoId: string;
  titulo: string;
  responsableId: string;
  fechaLimite: string;
  estado: EstadoTarea;
  visibilidad: Visibilidad;
  /** De dónde salió la tarea. Puede ser de un objetivo, de un issue o de una reunión. */
  objetivoId?: string;
  issueId?: string;
  eventoId?: string;
};

// ---------- Línea de tiempo ----------

export type TipoEvento = "reunion" | "visita" | "entrega" | "taller" | "otro";

export const TIPO_EVENTO_LABEL: Record<TipoEvento, string> = {
  reunion: "Reunión",
  visita: "Visita",
  entrega: "Entrega",
  taller: "Taller",
  otro: "Otro",
};

/** Algo que pasó (o va a pasar) en el proyecto: reunión, visita, entrega… */
export type Evento = {
  id: string;
  proyectoId: string;
  tipo: TipoEvento;
  titulo: string;
  fecha: string;
  participanteIds: string[];
  /** Acta o resumen: qué se habló, qué se decidió. */
  resumen: string;
  visibilidad: Visibilidad;
};

// ---------- Issues (EOS + análisis de causas) ----------

export type EstadoIssue = "abierto" | "en_analisis" | "resuelto";

export const ESTADO_ISSUE_LABEL: Record<EstadoIssue, string> = {
  abierto: "Abierto",
  en_analisis: "En análisis",
  resuelto: "Resuelto",
};

export type OrigenProblema = "medicion" | "observacion" | "reclamo" | "comentario";

export const ORIGEN_PROBLEMA_LABEL: Record<OrigenProblema, string> = {
  medicion: "Medición o registro",
  observacion: "Observación directa",
  reclamo: "Reclamo de cliente o usuario",
  comentario: "Comentario de alguien (sin verificar)",
};

/**
 * Definición del problema: separa los hechos de las opiniones antes de analizar causas.
 * Todos los campos arrancan vacíos y se completan antes de los 5 porqués.
 */
export type DefinicionProblema = {
  /** Qué debería pasar (el estándar, la meta o lo acordado). */
  esperado: string;
  /** Qué pasa en realidad, descripto como un hecho observable. */
  real: string;
  /** Dónde ocurre: área, proceso, máquina, producto. */
  donde: string;
  /** Desde cuándo o cuándo ocurre. */
  cuando: string;
  /** Cuánto o con qué frecuencia: el tamaño del problema. */
  magnitud: string;
  /** Cómo se detectó. */
  origen: OrigenProblema | "";
};

export const CAMPOS_DEFINICION: { campo: Exclude<keyof DefinicionProblema, "origen">; label: string; ayuda: string }[] = [
  { campo: "esperado", label: "¿Qué debería pasar?", ayuda: "El estándar, la meta o lo acordado." },
  { campo: "real", label: "¿Qué pasa en realidad?", ayuda: "Un hecho que se pueda ver o medir, no una opinión." },
  { campo: "donde", label: "¿Dónde ocurre?", ayuda: "Área, proceso, máquina, producto, cliente." },
  { campo: "cuando", label: "¿Desde cuándo o cuándo ocurre?", ayuda: "Fecha, turno, momento del proceso." },
  { campo: "magnitud", label: "¿Cuánto o con qué frecuencia?", ayuda: "Cantidad, porcentaje, veces por semana." },
];

/** Algo que bloquea el avance. Se trata en la reunión semanal (método IDS). */
export type Issue = {
  id: string;
  proyectoId: string;
  titulo: string;
  estado: EstadoIssue;
  responsableId: string;
  fecha: string;
  visibilidad: Visibilidad;
  /** Qué está bloqueando. */
  objetivoId?: string;
  tareaBloqueadaId?: string;
  /** Paso 1: definición del problema. La evidencia son los archivos con este issueId. */
  definicion: DefinicionProblema;
  /** Paso 2: 5 porqués. */
  porques: string[];
  /** Paso 3: causa raíz. */
  causaRaiz: string;
};

// ---------- Documentos (enlaces) ----------
// Los archivos viven en Google Drive (u otro lugar); la plataforma guarda el enlace y lo ordena.

export type CategoriaArchivo = "carpeta" | "cliente" | "trabajo" | "acta" | "entregable" | "evidencia";

export const CATEGORIA_ARCHIVO_LABEL: Record<CategoriaArchivo, string> = {
  carpeta: "Carpeta del proyecto",
  cliente: "Material del cliente",
  trabajo: "Trabajo en curso",
  acta: "Acta de reunión",
  entregable: "Entregable",
  evidencia: "Evidencia de un problema",
};

/** Tipo de enlace, deducido de la dirección. */
export type TipoEnlace = "carpeta" | "doc" | "hoja" | "presentacion" | "formulario" | "drive" | "pdf" | "web";

export const TIPO_ENLACE_LABEL: Record<TipoEnlace, string> = {
  carpeta: "Carpeta de Drive",
  doc: "Documento de Google",
  hoja: "Hoja de cálculo de Google",
  presentacion: "Presentación de Google",
  formulario: "Formulario de Google",
  drive: "Archivo de Drive",
  pdf: "PDF",
  web: "Enlace",
};

export type EstadoArchivo = "borrador" | "final";

export type Archivo = {
  id: string;
  proyectoId: string;
  nombre: string;
  url: string;
  tipo: TipoEnlace;
  subidoPorId: string;
  fecha: string;
  categoria: CategoriaArchivo;
  visibilidad: Visibilidad;
  estado: EstadoArchivo;
  /** A qué está asociado (opcional). */
  objetivoId?: string;
  eventoId?: string;
  issueId?: string;
};

// ---------- Comentarios ----------

export type TipoEntidad = "tarea" | "issue" | "evento";

export type Comentario = {
  id: string;
  entidad: TipoEntidad;
  entidadId: string;
  autorId: string;
  texto: string;
  fecha: string;
  visibilidad: Visibilidad;
};

// ---------- Ficha de cada persona ----------

/** Datos que cada persona carga en su ficha. Solo los edita la propia persona. */
export type TipoDatoPersona =
  | "presentacion"
  | "agenda"
  | "linkedin"
  | "whatsapp"
  | "telefono"
  | "web"
  | "facturacion"
  | "documento"
  | "calendario"
  | "horario"
  | "otro";

export const TIPO_DATO_LABEL: Record<TipoDatoPersona, string> = {
  presentacion: "Sobre mí",
  agenda: "Agenda para reservar reuniones",
  linkedin: "LinkedIn",
  whatsapp: "WhatsApp",
  telefono: "Teléfono",
  web: "Sitio web",
  facturacion: "Datos para facturar",
  documento: "Documento",
  calendario: "Calendario conectado",
  horario: "Horario en que toma reuniones",
  otro: "Otro dato",
};

/** Ayuda que se muestra al cargar cada tipo de dato. */
export const TIPO_DATO_AYUDA: Record<TipoDatoPersona, string> = {
  presentacion: "Unas líneas sobre vos: qué hacés, en qué te especializás.",
  agenda: "Tu enlace de Calendly, Google Calendar u otro para que te reserven una videollamada.",
  linkedin: "La dirección de tu perfil, por ejemplo https://www.linkedin.com/in/tu-nombre",
  whatsapp: "Con código de país y de área, por ejemplo +54 9 341 555 1234",
  telefono: "Con código de área.",
  web: "La dirección completa, que empiece con https://",
  facturacion: "Razón social, CUIT, condición frente al IVA, CBU o alias… lo que necesiten para pagarte o facturarte.",
  documento: "El enlace a un documento en Drive (CV, constancia de CUIT, presentación…).",
  calendario: "La dirección en formato iCal de un calendario que comparte solo disponible/ocupado.",
  horario: "Los días y el horario en que podés tener reuniones.",
  otro: "Cualquier otro dato útil.",
};

/** Datos que se cargan con su propio formulario (no con el general de "Agregar a mi ficha"). */
export const TIPOS_DATO_ESPECIALES: TipoDatoPersona[] = ["calendario", "horario"];

/** Tipos cuyo valor es un enlace (https). */
export const TIPOS_DATO_ENLACE: TipoDatoPersona[] = ["agenda", "linkedin", "web", "documento", "calendario"];

export type DatoPersona = {
  id: string;
  personaId: string;
  tipo: TipoDatoPersona;
  /** Nombre para mostrar (por ejemplo, el nombre del documento). Puede quedar vacío. */
  etiqueta: string;
  valor: string;
  /** Interno: solo lo ve el equipo BIORG (y la propia persona). */
  visibilidad: Visibilidad;
  fecha: string;
};

/** Nota interna del equipo BIORG sobre una persona. Nunca la ve la gente del cliente ni la propia persona. */
export type NotaPersona = {
  id: string;
  personaId: string;
  autorId: string;
  texto: string;
  fecha: string;
};

/** Período en que la persona no está disponible (vacaciones, licencia, viaje). */
export type Ausencia = {
  id: string;
  personaId: string;
  desde: string;
  hasta: string;
  motivo: string;
  visibilidad: Visibilidad;
};
