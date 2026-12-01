// Datos de ejemplo para ver la aplicación funcionando antes de conectar Supabase.
// Todos los nombres son ficticios.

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
} from "./types";
import { tipoDeEnlace } from "./formato";

export const personas: Persona[] = [
  // Equipo BIORG
  { id: "p-admin", nombre: "Ana Ferreyra", email: "ana@biorg.demo", rol: "admin", clienteId: null, puesto: "Directora", emoji: "🌻", color: "amarillo" },
  { id: "p-cons1", nombre: "Martín Ríos", email: "martin@biorg.demo", rol: "consultor", clienteId: null, puesto: "Consultor EOS", emoji: "🧭", color: "azul" },
  { id: "p-cons2", nombre: "Sofía Medina", email: "sofia@biorg.demo", rol: "consultor", clienteId: null, puesto: "Consultora de procesos", emoji: "🌱", color: "verde" },
  { id: "p-cons3", nombre: "Pablo Quiroga", email: "pablo@biorg.demo", rol: "consultor", clienteId: null, puesto: "Consultor de calidad" },

  // Cliente 1: Metalúrgica Del Litoral
  { id: "p-c1-1", nombre: "Jorge Paredes", email: "jorge@metlitoral.demo", rol: "directivo", clienteId: "c-1", puesto: "Gerente general", emoji: "🛠️", color: "naranja" },
  { id: "p-c1-2", nombre: "Carla Benítez", email: "carla@metlitoral.demo", rol: "integrante", clienteId: "c-1", puesto: "Jefa de producción", emoji: "⚡", color: "violeta" },
  { id: "p-c1-3", nombre: "Diego Acosta", email: "diego@metlitoral.demo", rol: "integrante", clienteId: "c-1", puesto: "Responsable de calidad" },
  { id: "p-c1-4", nombre: "Lucía Romero", email: "lucia@metlitoral.demo", rol: "integrante", clienteId: "c-1", puesto: "Administración" },

  // Cliente 2: Lácteos San Javier
  { id: "p-c2-1", nombre: "Raúl Giménez", email: "raul@lacteossj.demo", rol: "directivo", clienteId: "c-2", puesto: "Socio gerente" },
  { id: "p-c2-2", nombre: "Paula Sosa", email: "paula@lacteossj.demo", rol: "integrante", clienteId: "c-2", puesto: "Comercial" },
  { id: "p-c2-3", nombre: "Tomás Vega", email: "tomas@lacteossj.demo", rol: "integrante", clienteId: "c-2", puesto: "Planta" },

  // Cliente 3: Clínica Ribera
  { id: "p-c3-1", nombre: "Elena Castro", email: "elena@clinicaribera.demo", rol: "directivo", clienteId: "c-3", puesto: "Directora médica" },
  { id: "p-c3-2", nombre: "Nicolás Herrera", email: "nicolas@clinicaribera.demo", rol: "integrante", clienteId: "c-3", puesto: "Jefe de enfermería" },
  { id: "p-c3-3", nombre: "Valeria Luna", email: "valeria@clinicaribera.demo", rol: "integrante", clienteId: "c-3", puesto: "Recepción y turnos" },
];

export const clientes: Cliente[] = [
  { id: "c-1", nombre: "Metalúrgica Del Litoral", rubro: "Industria metalúrgica" },
  { id: "c-2", nombre: "Lácteos San Javier", rubro: "Alimentos" },
  { id: "c-3", nombre: "Clínica Ribera", rubro: "Salud" },
];

// Cada proyecto tiene su propio equipo, mezclando gente de BIORG y del cliente.
export const proyectos: Proyecto[] = [
  {
    id: "pr-1",
    clienteId: "c-1",
    nombre: "Implementación EOS",
    descripcion: "Ordenar la gestión con EOS: visión compartida, responsables claros, objetivos y reunión semanal.",
    estado: "en_curso",
    fechaInicio: "2026-09-01",
    fechaFin: "2027-03-31",
    responsableId: "p-cons1",
    participanteIds: ["p-cons1", "p-cons3", "p-c1-1", "p-c1-2", "p-c1-3", "p-c1-4"],
    rolesEquipo: { "p-cons1": "Consultor líder", "p-cons3": "Apoyo en calidad", "p-c1-1": "Referente del cliente" },
  },
  {
    id: "pr-2",
    clienteId: "c-1",
    nombre: "Mejora del proceso de producción",
    descripcion: "Reducir el scrap y los retrabajos en la línea de corte y plegado.",
    estado: "en_curso",
    fechaInicio: "2026-10-15",
    fechaFin: "2027-02-28",
    responsableId: "p-cons3",
    participanteIds: ["p-cons3", "p-c1-1", "p-c1-2", "p-c1-3"],
  },
  {
    id: "pr-3",
    clienteId: "c-2",
    nombre: "Mapa de procesos",
    descripcion: "Relevar y documentar los procesos clave, con responsables e indicadores.",
    estado: "en_curso",
    fechaInicio: "2026-10-01",
    fechaFin: "2027-01-31",
    responsableId: "p-cons2",
    participanteIds: ["p-cons2", "p-cons1", "p-c2-1", "p-c2-2", "p-c2-3"],
    rolesEquipo: { "p-cons2": "Consultora líder", "p-c2-1": "Referente del cliente" },
  },
  {
    id: "pr-4",
    clienteId: "c-3",
    nombre: "Organización de turnos y admisión",
    descripcion: "Bajar el tiempo de espera en admisión y ordenar la asignación de turnos.",
    estado: "planificado",
    fechaInicio: "2026-12-01",
    fechaFin: "2027-04-30",
    responsableId: "p-cons2",
    participanteIds: ["p-cons2", "p-c3-1", "p-c3-2", "p-c3-3"],
  },
];

export const objetivos: Objetivo[] = [
  { id: "o-1", proyectoId: "pr-1", titulo: "Definir la visión de la empresa (V/TO)", descripcion: "Valores, foco, meta a 10 años y plan a 1 año.", responsableId: "p-c1-1", fechaInicio: "2026-09-01", fechaLimite: "2026-11-15" },
  { id: "o-2", proyectoId: "pr-1", titulo: "Armar el organigrama de responsabilidades", descripcion: "Puestos, responsables y las 5 funciones clave de cada puesto.", responsableId: "p-cons1", fechaInicio: "2026-11-01", fechaLimite: "2026-12-20" },
  { id: "o-3", proyectoId: "pr-1", titulo: "Instalar la reunión semanal de 90 minutos", descripcion: "Agenda fija, scorecard y lista de issues.", responsableId: "p-c1-1", fechaInicio: "2026-12-01", fechaLimite: "2027-03-31" },

  { id: "o-4", proyectoId: "pr-2", titulo: "Medir la situación actual de scrap", descripcion: "Línea base de scrap y retrabajos por tipo de pieza.", responsableId: "p-c1-3", fechaInicio: "2026-10-15", fechaLimite: "2026-11-30" },
  { id: "o-5", proyectoId: "pr-2", titulo: "Estandarizar la puesta a punto de la plegadora", descripcion: "Instructivo, capacitación y control.", responsableId: "p-c1-2", fechaInicio: "2026-12-01", fechaLimite: "2027-01-15" },

  { id: "o-6", proyectoId: "pr-3", titulo: "Relevar los procesos comerciales", descripcion: "Desde el pedido hasta la facturación.", responsableId: "p-c2-2", fechaInicio: "2026-10-01", fechaLimite: "2026-12-10" },
  { id: "o-7", proyectoId: "pr-3", titulo: "Relevar los procesos de planta", descripcion: "Recepción de leche, elaboración y despacho.", responsableId: "p-c2-3", fechaInicio: "2026-11-15", fechaLimite: "2027-01-10" },

  { id: "o-8", proyectoId: "pr-4", titulo: "Diagnóstico del circuito de admisión", descripcion: "Tiempos, cuellos de botella y reclamos.", responsableId: "p-c3-3", fechaInicio: "2026-12-01", fechaLimite: "2026-12-22" },
];

const T = (t: Omit<Tarea, "visibilidad"> & { visibilidad?: Tarea["visibilidad"] }): Tarea => ({
  visibilidad: "compartido",
  ...t,
});

export const tareas: Tarea[] = [
  // pr-1 / o-1
  T({ id: "t-1", proyectoId: "pr-1", objetivoId: "o-1", titulo: "Taller de valores con el equipo directivo", responsableId: "p-cons1", fechaLimite: "2026-10-10", estado: "hecha" }),
  T({ id: "t-2", proyectoId: "pr-1", objetivoId: "o-1", titulo: "Redactar la meta a 10 años", responsableId: "p-c1-1", fechaLimite: "2026-10-30", estado: "hecha" }),
  T({ id: "t-3", proyectoId: "pr-1", objetivoId: "o-1", titulo: "Validar el plan a 1 año con los socios", responsableId: "p-c1-1", fechaLimite: "2026-11-15", estado: "en_curso" }),
  // pr-1 / o-2
  T({ id: "t-4", proyectoId: "pr-1", objetivoId: "o-2", titulo: "Listar las funciones actuales de cada área", responsableId: "p-c1-4", fechaLimite: "2026-12-01", estado: "en_curso" }),
  T({ id: "t-5", proyectoId: "pr-1", objetivoId: "o-2", titulo: "Borrador del organigrama de responsabilidades", responsableId: "p-cons1", fechaLimite: "2026-12-10", estado: "pendiente" }),
  T({ id: "t-6", proyectoId: "pr-1", objetivoId: "o-2", titulo: "Revisión con gerencia", responsableId: "p-c1-1", fechaLimite: "2026-12-20", estado: "pendiente" }),
  T({ id: "t-21", proyectoId: "pr-1", objetivoId: "o-2", titulo: "Preparar propuesta de puestos antes de la reunión", responsableId: "p-cons3", fechaLimite: "2026-12-05", estado: "pendiente", visibilidad: "interno" }),
  // pr-1 / o-3
  T({ id: "t-7", proyectoId: "pr-1", objetivoId: "o-3", titulo: "Definir los indicadores del scorecard", responsableId: "p-c1-2", fechaLimite: "2027-01-10", estado: "pendiente" }),
  T({ id: "t-8", proyectoId: "pr-1", objetivoId: "o-3", titulo: "Primera reunión semanal acompañada", responsableId: "p-cons1", fechaLimite: "2027-01-20", estado: "pendiente" }),
  // pr-1 / issue
  T({ id: "t-22", proyectoId: "pr-1", issueId: "i-1", titulo: "Agendar una reunión con los dos socios juntos", responsableId: "p-c1-4", fechaLimite: "2026-12-03", estado: "pendiente" }),
  T({ id: "t-23", proyectoId: "pr-1", issueId: "i-1", titulo: "Enviar el plan a 1 año resumido en una página", responsableId: "p-cons1", fechaLimite: "2026-11-30", estado: "en_curso" }),
  // pr-2
  T({ id: "t-9", proyectoId: "pr-2", objetivoId: "o-4", titulo: "Planilla de registro de scrap por turno", responsableId: "p-c1-3", fechaLimite: "2026-11-10", estado: "hecha" }),
  T({ id: "t-10", proyectoId: "pr-2", objetivoId: "o-4", titulo: "Registrar scrap durante 3 semanas", responsableId: "p-c1-2", fechaLimite: "2026-11-30", estado: "en_curso" }),
  T({ id: "t-11", proyectoId: "pr-2", objetivoId: "o-4", titulo: "Pareto de causas", responsableId: "p-cons3", fechaLimite: "2026-12-05", estado: "pendiente" }),
  T({ id: "t-12", proyectoId: "pr-2", objetivoId: "o-5", titulo: "Filmar la puesta a punto actual", responsableId: "p-c1-2", fechaLimite: "2026-12-12", estado: "pendiente" }),
  T({ id: "t-13", proyectoId: "pr-2", objetivoId: "o-5", titulo: "Redactar el instructivo", responsableId: "p-c1-3", fechaLimite: "2027-01-05", estado: "pendiente" }),
  T({ id: "t-24", proyectoId: "pr-2", eventoId: "ev-6", titulo: "Pedir al proveedor el certificado de la chapa", responsableId: "p-c1-3", fechaLimite: "2026-11-28", estado: "pendiente" }),
  // pr-3
  T({ id: "t-14", proyectoId: "pr-3", objetivoId: "o-6", titulo: "Entrevista con el área comercial", responsableId: "p-cons2", fechaLimite: "2026-11-20", estado: "hecha" }),
  T({ id: "t-15", proyectoId: "pr-3", objetivoId: "o-6", titulo: "Diagrama del proceso de pedidos", responsableId: "p-cons2", fechaLimite: "2026-12-01", estado: "en_curso" }),
  T({ id: "t-16", proyectoId: "pr-3", objetivoId: "o-6", titulo: "Definir responsable e indicadores", responsableId: "p-c2-1", fechaLimite: "2026-12-10", estado: "pendiente" }),
  T({ id: "t-17", proyectoId: "pr-3", objetivoId: "o-7", titulo: "Recorrida por planta", responsableId: "p-cons2", fechaLimite: "2026-12-05", estado: "pendiente" }),
  T({ id: "t-18", proyectoId: "pr-3", objetivoId: "o-7", titulo: "Relevar registros de recepción de leche", responsableId: "p-c2-3", fechaLimite: "2026-12-15", estado: "pendiente" }),
  // pr-4
  T({ id: "t-19", proyectoId: "pr-4", objetivoId: "o-8", titulo: "Medir tiempos de espera durante una semana", responsableId: "p-c3-3", fechaLimite: "2026-12-12", estado: "pendiente" }),
  T({ id: "t-20", proyectoId: "pr-4", objetivoId: "o-8", titulo: "Analizar reclamos del último año", responsableId: "p-c3-2", fechaLimite: "2026-12-18", estado: "pendiente" }),
];

export const eventos: Evento[] = [
  { id: "ev-1", proyectoId: "pr-1", tipo: "reunion", titulo: "Reunión de inicio", fecha: "2026-09-03", participanteIds: ["p-cons1", "p-c1-1", "p-c1-4"], resumen: "Presentamos la metodología EOS y acordamos el alcance. Próximo paso: taller de valores.", visibilidad: "compartido" },
  { id: "ev-2", proyectoId: "pr-1", tipo: "taller", titulo: "Taller de valores y foco", fecha: "2026-10-08", participanteIds: ["p-cons1", "p-cons3", "p-c1-1", "p-c1-2", "p-c1-3"], resumen: "Se definieron 4 valores centrales y el foco de la empresa. Quedó pendiente redactar la meta a 10 años.", visibilidad: "compartido" },
  { id: "ev-3", proyectoId: "pr-1", tipo: "reunion", titulo: "Revisión interna del avance", fecha: "2026-11-05", participanteIds: ["p-cons1", "p-cons3"], resumen: "Los socios no logran acordar el plan a 1 año. Proponemos una reunión con ambos y un resumen de una página.", visibilidad: "interno" },
  { id: "ev-4", proyectoId: "pr-1", tipo: "entrega", titulo: "Entrega de la V/TO versión 1", fecha: "2026-11-02", participanteIds: ["p-cons1", "p-c1-1"], resumen: "Se entregó la primera versión de la visión para revisión de los socios.", visibilidad: "compartido" },
  { id: "ev-5", proyectoId: "pr-1", tipo: "reunion", titulo: "Revisión del organigrama con gerencia", fecha: "2026-12-12", participanteIds: ["p-cons1", "p-c1-1"], resumen: "", visibilidad: "compartido" },
  { id: "ev-6", proyectoId: "pr-2", tipo: "visita", titulo: "Visita a planta: línea de plegado", fecha: "2026-11-18", participanteIds: ["p-cons3", "p-c1-2", "p-c1-3"], resumen: "Observamos tres puestas a punto. La mayor parte del scrap aparece en piezas de chapa de un proveedor nuevo.", visibilidad: "compartido" },
  { id: "ev-7", proyectoId: "pr-3", tipo: "reunion", titulo: "Entrevista área comercial", fecha: "2026-11-20", participanteIds: ["p-cons2", "p-c2-2"], resumen: "Se relevó el circuito de pedidos. Hay doble carga en planilla y sistema.", visibilidad: "compartido" },
];

const SIN_DEFINIR = { esperado: "", real: "", donde: "", cuando: "", magnitud: "", origen: "" } as const;

export const issues: Issue[] = [
  {
    id: "i-1",
    proyectoId: "pr-1",
    titulo: "Los socios no acuerdan el plan a 1 año",
    estado: "en_analisis",
    responsableId: "p-cons1",
    fecha: "2026-11-12",
    visibilidad: "compartido",
    objetivoId: "o-1",
    tareaBloqueadaId: "t-3",
    definicion: {
      esperado: "Plan a 1 año validado por ambos socios antes del 15 de noviembre.",
      real: "Se presentaron 3 versiones del plan y ninguna fue aprobada por los dos socios.",
      donde: "Reuniones de dirección (socios de comercial y de producción).",
      cuando: "Desde el 20 de octubre, en las 3 reuniones de revisión.",
      magnitud: "3 semanas de atraso; bloquea el objetivo de la visión y el inicio del organigrama.",
      origen: "observacion",
    },
    porques: [
      "¿Por qué no se valida el plan? Porque cada socio propone metas de facturación distintas.",
      "¿Por qué proponen metas distintas? Porque cada uno calcula con números de su propia área.",
      "¿Por qué usan números distintos? Porque no hay un tablero común de indicadores de la empresa.",
    ],
    causaRaiz: "",
  },
  {
    id: "i-2",
    proyectoId: "pr-2",
    titulo: "Hay mucho scrap con el proveedor nuevo",
    estado: "abierto",
    responsableId: "p-c1-3",
    fecha: "2026-11-19",
    visibilidad: "compartido",
    objetivoId: "o-4",
    definicion: {
      esperado: "Scrap menor al 3% en la línea de plegado.",
      real: "",
      donde: "Línea de plegado, piezas de chapa 2 mm.",
      cuando: "",
      magnitud: "",
      origen: "comentario",
    },
    porques: [],
    causaRaiz: "",
  },
  {
    id: "i-3",
    proyectoId: "pr-1",
    titulo: "Resistencia del jefe de administración a los cambios",
    estado: "abierto",
    responsableId: "p-cons3",
    fecha: "2026-11-20",
    visibilidad: "interno",
    definicion: { ...SIN_DEFINIR },
    porques: [],
    causaRaiz: "",
  },
];

// Enlaces de ejemplo: las direcciones son ficticias (no abren documentos reales).
const drive = {
  carpeta: (id: string) => `https://drive.google.com/drive/folders/demo-${id}`,
  doc: (id: string) => `https://docs.google.com/document/d/demo-${id}/edit`,
  hoja: (id: string) => `https://docs.google.com/spreadsheets/d/demo-${id}/edit`,
  presentacion: (id: string) => `https://docs.google.com/presentation/d/demo-${id}/edit`,
  archivo: (id: string) => `https://drive.google.com/file/d/demo-${id}/view`,
};

type DatosArchivo = Omit<Archivo, "tipo">;
const A = (a: DatosArchivo): Archivo => ({ ...a, tipo: tipoDeEnlace(a.url) });

export const archivos: Archivo[] = [
  // Carpetas de cada proyecto: una interna y una compartida con el cliente
  A({ id: "a-c1", proyectoId: "pr-1", nombre: "Carpeta interna BIORG", url: drive.carpeta("pr1-interna"), subidoPorId: "p-cons1", fecha: "2026-09-01", categoria: "carpeta", visibilidad: "interno", estado: "final" }),
  A({ id: "a-c2", proyectoId: "pr-1", nombre: "Carpeta compartida con Metalúrgica", url: drive.carpeta("pr1-compartida"), subidoPorId: "p-cons1", fecha: "2026-09-01", categoria: "carpeta", visibilidad: "compartido", estado: "final" }),
  A({ id: "a-c3", proyectoId: "pr-2", nombre: "Carpeta interna BIORG", url: drive.carpeta("pr2-interna"), subidoPorId: "p-cons3", fecha: "2026-10-15", categoria: "carpeta", visibilidad: "interno", estado: "final" }),
  A({ id: "a-c4", proyectoId: "pr-2", nombre: "Carpeta compartida de producción", url: drive.carpeta("pr2-compartida"), subidoPorId: "p-cons3", fecha: "2026-10-15", categoria: "carpeta", visibilidad: "compartido", estado: "final" }),
  A({ id: "a-c5", proyectoId: "pr-3", nombre: "Carpeta compartida con Lácteos San Javier", url: drive.carpeta("pr3-compartida"), subidoPorId: "p-cons2", fecha: "2026-10-01", categoria: "carpeta", visibilidad: "compartido", estado: "final" }),

  A({ id: "a-1", proyectoId: "pr-1", nombre: "Propuesta de consultoría EOS", url: drive.archivo("propuesta-eos"), subidoPorId: "p-cons1", fecha: "2026-08-25", categoria: "trabajo", visibilidad: "compartido", estado: "final" }),
  A({ id: "a-2", proyectoId: "pr-1", nombre: "Relevamiento inicial", url: drive.doc("relevamiento"), subidoPorId: "p-cons1", fecha: "2026-09-05", categoria: "trabajo", visibilidad: "interno", estado: "borrador" }),
  A({ id: "a-3", proyectoId: "pr-1", nombre: "Organigrama actual", url: drive.archivo("organigrama-actual"), subidoPorId: "p-c1-4", fecha: "2026-09-04", categoria: "cliente", visibilidad: "compartido", estado: "final", eventoId: "ev-1" }),
  A({ id: "a-4", proyectoId: "pr-1", nombre: "Acta reunión de inicio", url: drive.doc("acta-inicio"), subidoPorId: "p-cons1", fecha: "2026-09-03", categoria: "acta", visibilidad: "compartido", estado: "final", eventoId: "ev-1" }),
  A({ id: "a-5", proyectoId: "pr-1", nombre: "V/TO Metalúrgica Del Litoral v1", url: drive.presentacion("vto-v1"), subidoPorId: "p-cons1", fecha: "2026-11-02", categoria: "entregable", visibilidad: "compartido", estado: "final", objetivoId: "o-1", eventoId: "ev-4" }),
  A({ id: "a-6", proyectoId: "pr-1", nombre: "Notas internas taller de valores", url: drive.doc("notas-taller"), subidoPorId: "p-cons3", fecha: "2026-10-08", categoria: "trabajo", visibilidad: "interno", estado: "borrador", eventoId: "ev-2" }),
  A({ id: "a-7", proyectoId: "pr-1", nombre: "Borrador organigrama de responsabilidades", url: drive.hoja("organigrama-resp"), subidoPorId: "p-cons1", fecha: "2026-11-25", categoria: "trabajo", visibilidad: "interno", estado: "borrador", objetivoId: "o-2" }),
  A({ id: "a-14", proyectoId: "pr-1", nombre: "Comparación de las 3 versiones del plan", url: drive.hoja("comparacion-plan"), subidoPorId: "p-cons1", fecha: "2026-11-12", categoria: "evidencia", visibilidad: "compartido", estado: "final", issueId: "i-1" }),
  A({ id: "a-15", proyectoId: "pr-1", nombre: "Actas de las reuniones de dirección", url: drive.archivo("actas-direccion"), subidoPorId: "p-c1-4", fecha: "2026-11-12", categoria: "evidencia", visibilidad: "compartido", estado: "final", issueId: "i-1" }),
  A({ id: "a-8", proyectoId: "pr-2", nombre: "Diagnóstico de producción", url: drive.doc("diagnostico-produccion"), subidoPorId: "p-cons3", fecha: "2026-10-16", categoria: "trabajo", visibilidad: "compartido", estado: "final" }),
  A({ id: "a-9", proyectoId: "pr-2", nombre: "Planilla de scrap", url: drive.hoja("scrap"), subidoPorId: "p-c1-3", fecha: "2026-11-10", categoria: "entregable", visibilidad: "compartido", estado: "final", objetivoId: "o-4" }),
  A({ id: "a-10", proyectoId: "pr-2", nombre: "Fotos visita plegadora", url: drive.carpeta("fotos-plegadora"), subidoPorId: "p-cons3", fecha: "2026-11-18", categoria: "trabajo", visibilidad: "compartido", estado: "final", eventoId: "ev-6" }),
  A({ id: "a-11", proyectoId: "pr-3", nombre: "Alcance del mapa de procesos", url: drive.archivo("alcance-mapa"), subidoPorId: "p-cons2", fecha: "2026-09-28", categoria: "trabajo", visibilidad: "compartido", estado: "final" }),
  A({ id: "a-12", proyectoId: "pr-3", nombre: "Notas entrevista comercial", url: drive.doc("entrevista-comercial"), subidoPorId: "p-cons2", fecha: "2026-11-20", categoria: "acta", visibilidad: "compartido", estado: "final", objetivoId: "o-6", eventoId: "ev-7" }),
  A({ id: "a-13", proyectoId: "pr-3", nombre: "Listado de clientes y pedidos", url: drive.hoja("clientes-pedidos"), subidoPorId: "p-c2-2", fecha: "2026-11-21", categoria: "cliente", visibilidad: "compartido", estado: "final", objetivoId: "o-6" }),
];

export const comentarios: Comentario[] = [
  { id: "cm-1", entidad: "issue", entidadId: "i-1", autorId: "p-cons1", texto: "Lo tratamos en la reunión del jueves. Propongo armar un tablero común antes de volver a discutir metas.", fecha: "2026-11-13T15:20:00Z", visibilidad: "compartido" },
  { id: "cm-2", entidad: "issue", entidadId: "i-1", autorId: "p-c1-1", texto: "De acuerdo. Lucía puede juntar los números de cada área.", fecha: "2026-11-13T18:02:00Z", visibilidad: "compartido" },
  { id: "cm-3", entidad: "issue", entidadId: "i-1", autorId: "p-cons3", texto: "Ojo: el socio de comercial no quiere mostrar márgenes. Hablarlo aparte antes.", fecha: "2026-11-14T10:45:00Z", visibilidad: "interno" },
  { id: "cm-4", entidad: "evento", entidadId: "ev-6", autorId: "p-c1-2", texto: "Subí las fotos de la puesta a punto del turno tarde.", fecha: "2026-11-18T20:10:00Z", visibilidad: "compartido" },
];

// Fichas de las personas: datos que carga cada una, notas internas de BIORG y ausencias.
export const datosPersona: DatoPersona[] = [
  { id: "dp-1", personaId: "p-cons1", tipo: "presentacion", etiqueta: "", valor: "Consultor EOS certificado. Acompaño a empresas familiares a ordenar su gestión.", visibilidad: "compartido", fecha: "2026-09-01" },
  { id: "dp-2", personaId: "p-cons1", tipo: "agenda", etiqueta: "", valor: "https://calendly.com/demo-martin/30min", visibilidad: "compartido", fecha: "2026-09-01" },
  { id: "dp-3", personaId: "p-cons1", tipo: "linkedin", etiqueta: "", valor: "https://www.linkedin.com/in/demo-martin-rios", visibilidad: "compartido", fecha: "2026-09-01" },
  { id: "dp-4", personaId: "p-cons1", tipo: "whatsapp", etiqueta: "", valor: "+54 9 341 555 0101", visibilidad: "compartido", fecha: "2026-09-01" },
  { id: "dp-5", personaId: "p-cons1", tipo: "facturacion", etiqueta: "", valor: "Martín Ríos — Monotributo\nCUIT 20-00000000-0\nAlias: demo.martin.rios", visibilidad: "compartido", fecha: "2026-09-01" },
  { id: "dp-6", personaId: "p-cons1", tipo: "documento", etiqueta: "CV de Martín", valor: "https://drive.google.com/file/d/demo-cv-martin/view", visibilidad: "compartido", fecha: "2026-09-02" },
  { id: "dp-7", personaId: "p-cons1", tipo: "telefono", etiqueta: "Celular personal", valor: "+54 341 555 0199", visibilidad: "interno", fecha: "2026-09-02" },
  { id: "dp-8", personaId: "p-cons2", tipo: "agenda", etiqueta: "", valor: "https://calendar.google.com/calendar/appointments/demo-sofia", visibilidad: "compartido", fecha: "2026-10-01" },
  { id: "dp-9", personaId: "p-cons2", tipo: "linkedin", etiqueta: "", valor: "https://www.linkedin.com/in/demo-sofia-medina", visibilidad: "compartido", fecha: "2026-10-01" },
  { id: "dp-10", personaId: "p-c1-1", tipo: "whatsapp", etiqueta: "", valor: "+54 9 342 555 0202", visibilidad: "compartido", fecha: "2026-09-05" },
  { id: "dp-11", personaId: "p-c1-1", tipo: "facturacion", etiqueta: "Datos de la empresa", valor: "Metalúrgica Del Litoral S.A.\nCUIT 30-00000000-0\nResponsable inscripto", visibilidad: "compartido", fecha: "2026-09-05" },
  // Calendarios conectados (en la demo no se descargan: se generan ocupados de ejemplo) y horarios de reunión.
  { id: "dp-13", personaId: "p-cons1", tipo: "calendario", etiqueta: "Metalúrgica", valor: "https://calendar.google.com/calendar/ical/demo-martin-metalurgica/public/basic.ics", visibilidad: "interno", fecha: "2026-11-01" },
  { id: "dp-14", personaId: "p-cons1", tipo: "calendario", etiqueta: "Lácteos", valor: "https://calendar.google.com/calendar/ical/demo-martin-lacteos/public/basic.ics", visibilidad: "interno", fecha: "2026-11-01" },
  { id: "dp-15", personaId: "p-cons1", tipo: "horario", etiqueta: "", valor: '{"dias":[1,2,3,4,5],"desde":"09:00","hasta":"17:00"}', visibilidad: "compartido", fecha: "2026-11-01" },
  { id: "dp-16", personaId: "p-cons3", tipo: "calendario", etiqueta: "Personal", valor: "https://calendar.google.com/calendar/ical/demo-pablo/public/basic.ics", visibilidad: "interno", fecha: "2026-11-01" },
  { id: "dp-17", personaId: "p-c1-1", tipo: "calendario", etiqueta: "Trabajo", valor: "https://outlook.office365.com/owa/calendar/demo-jorge/calendar.ics", visibilidad: "interno", fecha: "2026-11-01" },
  { id: "dp-18", personaId: "p-c1-1", tipo: "horario", etiqueta: "", valor: '{"dias":[1,2,3,4],"desde":"08:00","hasta":"16:00"}', visibilidad: "compartido", fecha: "2026-11-01" },
  { id: "dp-19", personaId: "p-c1-2", tipo: "calendario", etiqueta: "Planta", valor: "https://calendar.google.com/calendar/ical/demo-carla/public/basic.ics", visibilidad: "interno", fecha: "2026-11-01" },
  { id: "dp-12", personaId: "p-c1-1", tipo: "documento", etiqueta: "Organigrama firmado", valor: "https://drive.google.com/file/d/demo-organigrama-firmado/view", visibilidad: "compartido", fecha: "2026-09-10" },
];

export const notasPersona: NotaPersona[] = [
  { id: "np-1", personaId: "p-c1-1", autorId: "p-cons1", texto: "Decide rápido, pero prefiere ver números antes de las reuniones. Mandarle el resumen el día anterior.", fecha: "2026-10-09T14:00:00Z" },
  { id: "np-2", personaId: "p-c1-4", autorId: "p-cons3", texto: "Muy ordenada con los datos. Es la mejor aliada para juntar la información de cada área.", fecha: "2026-11-14T11:00:00Z" },
];

export const ausencias: Ausencia[] = [
  { id: "au-1", personaId: "p-cons1", desde: "2026-12-22", hasta: "2027-01-05", motivo: "Vacaciones", visibilidad: "compartido" },
  { id: "au-2", personaId: "p-c1-2", desde: "2026-12-14", hasta: "2026-12-16", motivo: "Capacitación fuera de la planta", visibilidad: "compartido" },
];
