// Datos de ejemplo para ver la aplicación funcionando antes de conectar Supabase.
// Todos los nombres son ficticios.

import type {
  Cliente,
  Documento,
  Entregable,
  Objetivo,
  Persona,
  Proyecto,
  Tarea,
} from "./types";

export const personas: Persona[] = [
  // Equipo BIORG
  { id: "p-admin", nombre: "Ana Ferreyra", email: "ana@biorg.demo", rol: "admin", clienteId: null, puesto: "Directora" },
  { id: "p-cons1", nombre: "Martín Ríos", email: "martin@biorg.demo", rol: "consultor", clienteId: null, puesto: "Consultor EOS" },
  { id: "p-cons2", nombre: "Sofía Medina", email: "sofia@biorg.demo", rol: "consultor", clienteId: null, puesto: "Consultora de procesos" },

  // Cliente 1: Metalúrgica Del Litoral
  { id: "p-c1-1", nombre: "Jorge Paredes", email: "jorge@metlitoral.demo", rol: "directivo", clienteId: "c-1", puesto: "Gerente general" },
  { id: "p-c1-2", nombre: "Carla Benítez", email: "carla@metlitoral.demo", rol: "integrante", clienteId: "c-1", puesto: "Jefa de producción" },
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
  { id: "c-1", nombre: "Metalúrgica Del Litoral", rubro: "Industria metalúrgica", consultorIds: ["p-cons1"] },
  { id: "c-2", nombre: "Lácteos San Javier", rubro: "Alimentos", consultorIds: ["p-cons1", "p-cons2"] },
  { id: "c-3", nombre: "Clínica Ribera", rubro: "Salud", consultorIds: ["p-cons2"] },
];

export const proyectos: Proyecto[] = [
  {
    id: "pr-1",
    clienteId: "c-1",
    nombre: "Implementación EOS",
    descripcion: "Ordenar la gestión con EOS: visión compartida, responsables claros, Rocks trimestrales y reunión semanal.",
    estado: "en_curso",
    fechaInicio: "2026-09-01",
    fechaFin: "2027-03-31",
    responsableId: "p-cons1",
    participanteIds: ["p-c1-1", "p-c1-2", "p-c1-3", "p-c1-4"],
  },
  {
    id: "pr-2",
    clienteId: "c-1",
    nombre: "Mejora del proceso de producción",
    descripcion: "Reducir el scrap y los retrabajos en la línea de corte y plegado.",
    estado: "en_curso",
    fechaInicio: "2026-10-15",
    fechaFin: "2027-02-28",
    responsableId: "p-cons1",
    participanteIds: ["p-c1-1", "p-c1-2", "p-c1-3"],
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
    participanteIds: ["p-c2-1", "p-c2-2", "p-c2-3"],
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
    participanteIds: ["p-c3-1", "p-c3-2", "p-c3-3"],
  },
];

export const objetivos: Objetivo[] = [
  { id: "o-1", proyectoId: "pr-1", titulo: "Definir la visión de la empresa (V/TO)", descripcion: "Valores, foco, meta a 10 años y plan a 1 año.", responsableId: "p-c1-1", fechaLimite: "2026-11-15" },
  { id: "o-2", proyectoId: "pr-1", titulo: "Armar el organigrama de responsabilidades", descripcion: "Puestos, responsables y las 5 funciones clave de cada puesto.", responsableId: "p-cons1", fechaLimite: "2026-12-20" },
  { id: "o-3", proyectoId: "pr-1", titulo: "Instalar la reunión semanal de 90 minutos", descripcion: "Agenda fija, scorecard y lista de temas.", responsableId: "p-c1-1", fechaLimite: "2027-01-31" },

  { id: "o-4", proyectoId: "pr-2", titulo: "Medir la situación actual de scrap", descripcion: "Línea base de scrap y retrabajos por tipo de pieza.", responsableId: "p-c1-3", fechaLimite: "2026-11-30" },
  { id: "o-5", proyectoId: "pr-2", titulo: "Estandarizar la puesta a punto de la plegadora", descripcion: "Instructivo, capacitación y control.", responsableId: "p-c1-2", fechaLimite: "2027-01-15" },

  { id: "o-6", proyectoId: "pr-3", titulo: "Relevar los procesos comerciales", descripcion: "Desde el pedido hasta la facturación.", responsableId: "p-c2-2", fechaLimite: "2026-12-10" },
  { id: "o-7", proyectoId: "pr-3", titulo: "Relevar los procesos de planta", descripcion: "Recepción de leche, elaboración y despacho.", responsableId: "p-c2-3", fechaLimite: "2027-01-10" },

  { id: "o-8", proyectoId: "pr-4", titulo: "Diagnóstico del circuito de admisión", descripcion: "Tiempos, cuellos de botella y reclamos.", responsableId: "p-c3-3", fechaLimite: "2026-12-22" },
];

export const tareas: Tarea[] = [
  // o-1
  { id: "t-1", objetivoId: "o-1", titulo: "Taller de valores con el equipo directivo", responsableId: "p-cons1", fechaLimite: "2026-10-10", estado: "hecha" },
  { id: "t-2", objetivoId: "o-1", titulo: "Redactar la meta a 10 años", responsableId: "p-c1-1", fechaLimite: "2026-10-30", estado: "hecha" },
  { id: "t-3", objetivoId: "o-1", titulo: "Validar el plan a 1 año con los socios", responsableId: "p-c1-1", fechaLimite: "2026-11-15", estado: "en_curso" },
  // o-2
  { id: "t-4", objetivoId: "o-2", titulo: "Listar las funciones actuales de cada área", responsableId: "p-c1-4", fechaLimite: "2026-12-01", estado: "en_curso" },
  { id: "t-5", objetivoId: "o-2", titulo: "Borrador del organigrama de responsabilidades", responsableId: "p-cons1", fechaLimite: "2026-12-10", estado: "pendiente" },
  { id: "t-6", objetivoId: "o-2", titulo: "Revisión con gerencia", responsableId: "p-c1-1", fechaLimite: "2026-12-20", estado: "pendiente" },
  // o-3
  { id: "t-7", objetivoId: "o-3", titulo: "Definir los indicadores del scorecard", responsableId: "p-c1-2", fechaLimite: "2027-01-10", estado: "pendiente" },
  { id: "t-8", objetivoId: "o-3", titulo: "Primera reunión semanal acompañada", responsableId: "p-cons1", fechaLimite: "2027-01-20", estado: "pendiente" },
  // o-4
  { id: "t-9", objetivoId: "o-4", titulo: "Planilla de registro de scrap por turno", responsableId: "p-c1-3", fechaLimite: "2026-11-10", estado: "hecha" },
  { id: "t-10", objetivoId: "o-4", titulo: "Registrar scrap durante 3 semanas", responsableId: "p-c1-2", fechaLimite: "2026-11-30", estado: "en_curso" },
  { id: "t-11", objetivoId: "o-4", titulo: "Pareto de causas", responsableId: "p-c1-3", fechaLimite: "2026-12-05", estado: "pendiente" },
  // o-5
  { id: "t-12", objetivoId: "o-5", titulo: "Filmar la puesta a punto actual", responsableId: "p-c1-2", fechaLimite: "2026-12-12", estado: "pendiente" },
  { id: "t-13", objetivoId: "o-5", titulo: "Redactar el instructivo", responsableId: "p-c1-3", fechaLimite: "2027-01-05", estado: "pendiente" },
  // o-6
  { id: "t-14", objetivoId: "o-6", titulo: "Entrevista con el área comercial", responsableId: "p-cons2", fechaLimite: "2026-11-20", estado: "hecha" },
  { id: "t-15", objetivoId: "o-6", titulo: "Diagrama del proceso de pedidos", responsableId: "p-cons2", fechaLimite: "2026-12-01", estado: "en_curso" },
  { id: "t-16", objetivoId: "o-6", titulo: "Definir responsable e indicadores", responsableId: "p-c2-1", fechaLimite: "2026-12-10", estado: "pendiente" },
  // o-7
  { id: "t-17", objetivoId: "o-7", titulo: "Recorrida por planta", responsableId: "p-cons2", fechaLimite: "2026-12-05", estado: "pendiente" },
  { id: "t-18", objetivoId: "o-7", titulo: "Relevar registros de recepción de leche", responsableId: "p-c2-3", fechaLimite: "2026-12-15", estado: "pendiente" },
  // o-8
  { id: "t-19", objetivoId: "o-8", titulo: "Medir tiempos de espera durante una semana", responsableId: "p-c3-3", fechaLimite: "2026-12-12", estado: "pendiente" },
  { id: "t-20", objetivoId: "o-8", titulo: "Analizar reclamos del último año", responsableId: "p-c3-2", fechaLimite: "2026-12-18", estado: "pendiente" },
];

export const documentos: Documento[] = [
  { id: "d-1", proyectoId: "pr-1", nombre: "Propuesta de consultoría EOS.pdf", tipo: "pdf", tamanoKb: 820, subidoPorId: "p-cons1", fecha: "2026-08-25" },
  { id: "d-2", proyectoId: "pr-1", nombre: "Relevamiento inicial.docx", tipo: "word", tamanoKb: 145, subidoPorId: "p-cons1", fecha: "2026-09-05" },
  { id: "d-3", proyectoId: "pr-2", nombre: "Diagnóstico de producción.html", tipo: "html", tamanoKb: 64, subidoPorId: "p-cons1", fecha: "2026-10-16" },
  { id: "d-4", proyectoId: "pr-3", nombre: "Alcance del mapa de procesos.pdf", tipo: "pdf", tamanoKb: 410, subidoPorId: "p-cons2", fecha: "2026-09-28" },
];

export const entregables: Entregable[] = [
  { id: "e-1", objetivoId: "o-1", nombre: "V-TO Metalúrgica Del Litoral v1.pdf", tipo: "pdf", tamanoKb: 230, subidoPorId: "p-cons1", fecha: "2026-11-02" },
  { id: "e-2", objetivoId: "o-4", nombre: "Planilla de scrap.xlsx", tipo: "excel", tamanoKb: 52, subidoPorId: "p-c1-3", fecha: "2026-11-10" },
  { id: "e-3", objetivoId: "o-6", nombre: "Notas entrevista comercial.docx", tipo: "word", tamanoKb: 38, subidoPorId: "p-cons2", fecha: "2026-11-20" },
];
