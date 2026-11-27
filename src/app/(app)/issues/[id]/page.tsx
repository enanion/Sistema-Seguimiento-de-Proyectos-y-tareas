import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangleIcon, CheckCircle2Icon, LinkIcon } from "lucide-react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Encabezado, EstadoIssueBadge, VisibilidadBadge } from "@/components/comunes";
import { Comentarios, ListaArchivos, ListaTareas } from "@/components/bloques";
import { DialogoNuevaTarea, DialogoAgregarEnlace } from "@/components/formularios";
import { AnalisisEditor, CambiarEstadoIssue, DefinicionProblemaEditor } from "@/components/issue-editor";
import { BotonEliminar, EditarIssue } from "@/components/edicion";
import {
  filtrarTareas,
  getArchivos,
  getClienteSinControl,
  getEquipo,
  getIssue,
  getObjetivo,
  getProyectoSinControl,
  getTarea,
  getUsuarioActual,
  nombreDe,
  opcionPersona,
  puedeEditarIssue,
  puedeEditarProyecto,
} from "@/lib/datos";
import { avisosDefinicion, fecha } from "@/lib/formato";
import { esBiorg } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/issues/[id]">) {
  const i = await getIssue((await params).id);
  return { title: i?.titulo ?? "Issue" };
}

function Paso({ numero, titulo, bajada, listo, children, accion }: {
  numero: number;
  titulo: string;
  bajada: string;
  listo: boolean;
  children: React.ReactNode;
  accion?: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-3 text-base">
          <span
            className={
              listo
                ? "flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-teal text-sm font-bold text-white"
                : "flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/40 text-sm font-bold text-muted-foreground"
            }
          >
            {listo ? <CheckCircle2Icon className="size-4" /> : numero}
          </span>
          {titulo}
        </CardTitle>
        <CardDescription className="pl-10">{bajada}</CardDescription>
        {accion && <CardAction>{accion}</CardAction>}
      </CardHeader>
      <CardContent className="sm:pl-14">{children}</CardContent>
    </Card>
  );
}

export default async function IssuePage({ params }: PageProps<"/issues/[id]">) {
  const { id } = await params;
  const [usuario, issue] = await Promise.all([getUsuarioActual(), getIssue(id)]);
  if (!issue) notFound();

  const proyecto = getProyectoSinControl(issue.proyectoId)!;
  const cliente = getClienteSinControl(proyecto.clienteId)!;
  const editable = puedeEditarIssue(usuario, issue);
  const interno = esBiorg(usuario);
  const evidencias = getArchivos(usuario, { issueId: issue.id });
  const tareas = filtrarTareas(usuario, { issueId: issue.id });
  const avisos = avisosDefinicion(issue.definicion, evidencias.length);
  const objetivo = issue.objetivoId ? getObjetivo(issue.objetivoId) : undefined;
  const bloqueada = issue.tareaBloqueadaId ? getTarea(issue.tareaBloqueadaId) : undefined;
  const opcionesEquipo = getEquipo(proyecto).map(opcionPersona);

  return (
    <>
      <Encabezado
        antetitulo={
          <Link href={`/proyectos/${proyecto.id}`} className="hover:underline">
            {cliente.nombre} · {proyecto.nombre}
          </Link>
        }
        titulo={issue.titulo}
        bajada={
          <span className="flex flex-wrap items-center gap-2">
            <EstadoIssueBadge estado={issue.estado} />
            <VisibilidadBadge visibilidad={issue.visibilidad} />
            <span className="text-sm">
              Responsable: {nombreDe(issue.responsableId)} · Abierto el {fecha(issue.fecha)}
            </span>
          </span>
        }
        acciones={
          editable ? (
            <>
              <CambiarEstadoIssue issueId={issue.id} estado={issue.estado} />
              <EditarIssue issue={issue} personas={opcionesEquipo} mostrarVisibilidad={interno} />
              {puedeEditarProyecto(usuario, proyecto) && (
                <BotonEliminar
                  tipo="issue"
                  id={issue.id}
                  nombre={`el issue "${issue.titulo}"`}
                  advertencia="Se borran también sus acciones (tareas)."
                  irA={`/proyectos/${proyecto.id}?tab=issues`}
                />
              )}
            </>
          ) : undefined
        }
      />

      {(objetivo || bloqueada) && (
        <div className="mb-6 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
          {objetivo && (
            <span className="flex items-center gap-1.5">
              <LinkIcon className="size-3.5" /> Objetivo: <span className="text-foreground">{objetivo.titulo}</span>
            </span>
          )}
          {bloqueada && (
            <span className="flex items-center gap-1.5">
              <AlertTriangleIcon className="size-3.5 text-amber-600" /> Bloquea la tarea:{" "}
              <span className="text-foreground">{bloqueada.titulo}</span>
            </span>
          )}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Paso
            numero={1}
            titulo="Definir el problema"
            bajada="Antes de buscar causas, describir el problema con hechos: qué se esperaba, qué pasa, dónde, cuándo y cuánto."
            listo={avisos.length === 0}
          >
            {avisos.length > 0 && (
              <ul className="mb-4 space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
                {avisos.map((a) => (
                  <li key={a} className="flex gap-2">
                    <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" /> {a}
                  </li>
                ))}
              </ul>
            )}
            <DefinicionProblemaEditor issueId={issue.id} definicion={issue.definicion} editable={editable} />
          </Paso>

          <Paso
            numero={2}
            titulo="Evidencia"
            bajada="Fotos, registros, planillas, reclamos o actas que muestren el problema."
            listo={evidencias.length > 0}
            accion={
              <DialogoAgregarEnlace
                proyectoId={proyecto.id}
                issueId={issue.id}
                categoria="evidencia"
                mostrarVisibilidad={interno && issue.visibilidad !== "interno"}
                texto="Agregar evidencia"
                categorias={["evidencia"]}
              />
            }
          >
            <ListaArchivos archivos={evidencias} mostrarCategoria={false} usuario={usuario} editable={puedeEditarProyecto(usuario, proyecto)} vacio="Todavía no hay evidencia. Sin evidencia, el problema puede ser solo una impresión. Agregá el enlace a fotos, registros o planillas en Drive." />
          </Paso>

          <Paso
            numero={3}
            titulo="Análisis de causas: 5 porqués"
            bajada="Preguntar por qué hasta llegar a una causa sobre la que se pueda actuar."
            listo={issue.porques.length > 0 && !!issue.causaRaiz}
          >
            <AnalisisEditor issueId={issue.id} porques={issue.porques} causaRaiz={issue.causaRaiz} editable={editable} />
          </Paso>

          <Paso
            numero={4}
            titulo="Acciones"
            bajada="Tareas para eliminar la causa raíz, con responsable y fecha."
            listo={tareas.length > 0}
            accion={
              editable ? (
                <DialogoNuevaTarea
                  proyectoId={proyecto.id}
                  issueId={issue.id}
                  contexto={`Para resolver: ${issue.titulo}`}
                  personas={opcionesEquipo}
                  mostrarVisibilidad={interno && issue.visibilidad !== "interno"}
                  textoBoton="Agregar acción"
                />
              ) : undefined
            }
          >
            <ListaTareas
              tareas={tareas}
              usuario={usuario}
              editable={puedeEditarProyecto(usuario, proyecto)}
              personas={opcionesEquipo}
              vacio="Todavía no hay acciones definidas."
            />
          </Paso>
        </div>

        <aside>
          <Card>
            <CardContent>
              <Comentarios entidad="issue" entidadId={issue.id} visibilidad={issue.visibilidad} usuario={usuario} />
            </CardContent>
          </Card>
        </aside>
      </div>
    </>
  );
}
