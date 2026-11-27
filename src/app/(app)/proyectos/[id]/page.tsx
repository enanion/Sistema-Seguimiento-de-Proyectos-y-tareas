import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarIcon, FileIcon, FileSpreadsheetIcon, FileTextIcon, FileCodeIcon, TargetIcon, UserIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardAction } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AvatarPersona,
  BarraProgreso,
  Encabezado,
  EstadoProyectoBadge,
  EstadoTareaBadge,
  Vacio,
} from "@/components/comunes";
import {
  BotonSubirArchivo,
  CheckTarea,
  DialogoNuevaTarea,
  DialogoNuevoObjetivo,
  type OpcionPersona,
} from "@/components/proyecto-interactivo";
import {
  getClienteSinControl,
  getDocumentos,
  getEntregables,
  getObjetivos,
  getPersona,
  getPersonasAsignables,
  getProyecto,
  getTareasDeObjetivo,
  getTareasDeProyecto,
  getUsuarioActual,
  puedeEditarProyecto,
} from "@/lib/datos";
import { fecha, progreso, tamano } from "@/lib/formato";
import { ROL_LABEL, type Archivo } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/proyectos/[id]">) {
  const p = await getProyecto((await params).id);
  return { title: p?.nombre ?? "Proyecto" };
}

const ICONO_ARCHIVO: Record<Archivo["tipo"], typeof FileIcon> = {
  pdf: FileTextIcon,
  word: FileTextIcon,
  excel: FileSpreadsheetIcon,
  html: FileCodeIcon,
  otro: FileIcon,
};

function ListaArchivos({ archivos }: { archivos: Archivo[] }) {
  return (
    <ul className="divide-y rounded-lg border bg-background">
      {archivos.map((a) => {
        const Icono = ICONO_ARCHIVO[a.tipo];
        return (
          <li key={a.id} className="flex items-center gap-3 px-3 py-2.5">
            <Icono className="size-5 shrink-0 text-brand-teal-dark" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{a.nombre}</p>
              <p className="text-xs text-muted-foreground">
                {getPersona(a.subidoPorId)?.nombre} · {fecha(a.fecha)} · {tamano(a.tamanoKb)}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default async function ProyectoPage({ params }: PageProps<"/proyectos/[id]">) {
  const { id } = await params;
  const [usuario, proyecto] = await Promise.all([getUsuarioActual(), getProyecto(id)]);
  if (!proyecto) notFound();

  const cliente = getClienteSinControl(proyecto.clienteId)!;
  const editable = puedeEditarProyecto(usuario, proyecto);
  const objetivos = getObjetivos(proyecto.id);
  const documentos = getDocumentos(proyecto.id);
  const avance = progreso(getTareasDeProyecto(proyecto.id));
  const responsable = getPersona(proyecto.responsableId);
  const asignables: OpcionPersona[] = getPersonasAsignables(proyecto).map((p) => ({
    id: p.id,
    nombre: p.nombre,
    detalle: p.puesto ?? ROL_LABEL[p.rol],
  }));
  const equipo = [...new Set([proyecto.responsableId, ...proyecto.participanteIds])]
    .map((pid) => getPersona(pid))
    .filter((p) => p !== undefined);

  return (
    <>
      <Encabezado
        antetitulo={
          <Link href={`/clientes/${cliente.id}`} className="hover:underline">
            {cliente.nombre}
          </Link>
        }
        titulo={proyecto.nombre}
        bajada={proyecto.descripcion}
        acciones={editable ? <DialogoNuevoObjetivo proyectoId={proyecto.id} personas={asignables} /> : undefined}
      />

      <Card className="mb-6" size="sm">
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Estado</p>
            <EstadoProyectoBadge estado={proyecto.estado} />
          </div>
          <div>
            <p className="mb-1 flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarIcon className="size-3" /> Período
            </p>
            <p className="text-sm font-medium">
              {fecha(proyecto.fechaInicio, true)} → {fecha(proyecto.fechaFin)}
            </p>
          </div>
          <div>
            <p className="mb-1 flex items-center gap-1 text-xs text-muted-foreground">
              <UserIcon className="size-3" /> Responsable
            </p>
            <p className="text-sm font-medium">{responsable?.nombre}</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Avance general</p>
            <BarraProgreso valor={avance} />
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="objetivos">
        <TabsList>
          <TabsTrigger value="objetivos">Objetivos y tareas ({objetivos.length})</TabsTrigger>
          <TabsTrigger value="documentos">Documentos ({documentos.length})</TabsTrigger>
          <TabsTrigger value="equipo">Equipo ({equipo.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="objetivos" className="mt-4 space-y-4">
          {objetivos.length === 0 && <Vacio>Este proyecto todavía no tiene objetivos.</Vacio>}
          {objetivos.map((o, i) => {
            const tareas = getTareasDeObjetivo(o.id);
            const entregables = getEntregables(o.id);
            return (
              <Card key={o.id}>
                <CardHeader>
                  <CardTitle className="flex items-start gap-2 text-base">
                    <TargetIcon className="mt-0.5 size-4 shrink-0 text-brand-teal" />
                    <span>
                      <span className="text-muted-foreground">Objetivo {i + 1}.</span> {o.titulo}
                    </span>
                  </CardTitle>
                  <CardDescription>
                    {o.descripcion && <span className="block">{o.descripcion}</span>}
                    <span className="mt-1 block text-xs">
                      Responsable: {getPersona(o.responsableId)?.nombre} · Fecha límite: {fecha(o.fechaLimite)}
                    </span>
                  </CardDescription>
                  <CardAction className="w-40">
                    <BarraProgreso valor={progreso(tareas)} />
                  </CardAction>
                </CardHeader>
                <CardContent className="grid gap-6 lg:grid-cols-3">
                  <div className="lg:col-span-2">
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-sm font-semibold">Tareas</h3>
                      {editable && (
                        <DialogoNuevaTarea objetivoId={o.id} objetivoTitulo={o.titulo} personas={asignables} />
                      )}
                    </div>
                    {tareas.length === 0 ? (
                      <Vacio>Sin tareas todavía.</Vacio>
                    ) : (
                      <ul className="divide-y rounded-lg border bg-background">
                        {tareas.map((t) => {
                          const resp = getPersona(t.responsableId);
                          return (
                            <li key={t.id} className="flex items-start gap-3 px-3 py-2.5">
                              <CheckTarea
                                tareaId={t.id}
                                estado={t.estado}
                                titulo={t.titulo}
                                habilitado={editable || t.responsableId === usuario.id}
                              />
                              <div className="min-w-0 flex-1">
                                <p className={t.estado === "hecha" ? "text-muted-foreground line-through" : "font-medium"}>
                                  {t.titulo}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {resp?.nombre} · {fecha(t.fechaLimite, true)}
                                </p>
                              </div>
                              {resp && <AvatarPersona nombre={resp.nombre} className="hidden sm:flex" />}
                              <EstadoTareaBadge estado={t.estado} fechaLimite={t.fechaLimite} />
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-sm font-semibold">Entregables</h3>
                      <BotonSubirArchivo texto="Subir" />
                    </div>
                    {entregables.length === 0 ? (
                      <Vacio>Sin entregables todavía.</Vacio>
                    ) : (
                      <ListaArchivos archivos={entregables} />
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="documentos" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Documentos del proyecto</CardTitle>
              <CardDescription>Propuesta, relevamientos, diagnósticos y todo lo que describe el proyecto.</CardDescription>
              {editable && (
                <CardAction>
                  <BotonSubirArchivo texto="Subir documento" />
                </CardAction>
              )}
            </CardHeader>
            <CardContent>
              {documentos.length === 0 ? <Vacio>No hay documentos cargados.</Vacio> : <ListaArchivos archivos={documentos} />}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="equipo" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Equipo del proyecto</CardTitle>
              <CardDescription>Personas que pueden ver este proyecto.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {equipo.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 rounded-lg border bg-background p-3">
                    <AvatarPersona nombre={p.nombre} className="size-9" />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{p.nombre}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {p.puesto ?? ROL_LABEL[p.rol]}
                        {p.clienteId === null && " · BIORG"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
