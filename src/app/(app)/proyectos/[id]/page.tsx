import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangleIcon,
  CalendarIcon,
  CalendarSearchIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  FlagIcon,
  HandshakeIcon,
  LockIcon,
  MapPinIcon,
  PackageCheckIcon,
  PresentationIcon,
  TargetIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AvatarPersona,
  BarraProgreso,
  Encabezado,
  EstadoIssueBadge,
  EstadoProyectoBadge,
  Vacio,
  VisibilidadBadge,
} from "@/components/comunes";
import { Comentarios, IconoEnlace, ListaArchivos, ListaTareas } from "@/components/bloques";
import { DialogoProyecto } from "@/components/formularios-admin";
import { BotonEliminar, EditarEvento, EditarObjetivo } from "@/components/edicion";
import {
  DialogoNuevaTarea,
  DialogoNuevoEvento,
  DialogoNuevoIssue,
  DialogoNuevoObjetivo,
  DialogoAgregarEnlace,
  type OpcionPersona,
} from "@/components/formularios";
import { AvisoAusencia, BotonReservar, EnlacePersona } from "@/components/contacto";
import {
  agendaDe,
  ausenciaCercana,
  filtrarTareas,
  getArchivos,
  getClienteSinControl,
  getComentarios,
  getEquipo,
  getEventos,
  getIssues,
  getObjetivos,
  getPersonas,
  getProyecto,
  getUsuarioActual,
  avatarDe,
  nombreDe,
  opcionPersona,
  puedeEditarProyecto,
} from "@/lib/datos";
import { avisosDefinicion, fecha, hoyISO, progreso } from "@/lib/formato";
import {
  CATEGORIA_ARCHIVO_LABEL,
  ROL_LABEL,
  TIPO_EVENTO_LABEL,
  esBiorg,
  type Ausencia,
  type CategoriaArchivo,
  type Evento,
  type Persona,
  type TipoEvento,
} from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/proyectos/[id]">) {
  const p = await getProyecto((await params).id);
  return { title: p?.nombre ?? "Proyecto" };
}

const ICONO_EVENTO: Record<TipoEvento, typeof CalendarIcon> = {
  reunion: UsersIcon,
  visita: MapPinIcon,
  entrega: PackageCheckIcon,
  taller: PresentationIcon,
  otro: FlagIcon,
};

const PESTANAS = ["objetivos", "linea", "issues", "documentos", "equipo"];

export default async function ProyectoPage({ params, searchParams }: PageProps<"/proyectos/[id]">) {
  const { id } = await params;
  const { tab } = await searchParams;
  const pestana = typeof tab === "string" && PESTANAS.includes(tab) ? tab : "objetivos";
  const [usuario, proyecto] = await Promise.all([getUsuarioActual(), getProyecto(id)]);
  if (!proyecto) notFound();

  const cliente = getClienteSinControl(proyecto.clienteId)!;
  const editable = puedeEditarProyecto(usuario, proyecto);
  const interno = esBiorg(usuario);
  const equipo = getEquipo(proyecto);
  const opcionesEquipo: OpcionPersona[] = equipo.map(opcionPersona);

  const objetivos = getObjetivos(proyecto.id);
  const tareas = filtrarTareas(usuario, { proyectoId: proyecto.id });
  const eventos = getEventos(usuario, proyecto.id);
  const issues = getIssues(usuario, proyecto.id);
  const archivos = getArchivos(usuario, { proyectoId: proyecto.id });
  const issuesAbiertos = issues.filter((i) => i.estado !== "resuelto");
  const carpetas = archivos.filter((a) => a.categoria === "carpeta");
  const opcionesTareas = tareas.filter((t) => t.estado !== "hecha").map((t) => ({ id: t.id, nombre: t.titulo }));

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
        acciones={
          <>
            <Button asChild variant="outline">
              <Link href={`/buscar-horario?proyecto=${proyecto.id}`}>
                <CalendarSearchIcon /> Buscar horario
              </Link>
            </Button>
            {editable && (
              <>
                <DialogoProyecto
                  clienteId={cliente.id}
                  nombreCliente={cliente.nombre}
                  proyecto={proyecto}
                  biorg={getPersonas().filter(esBiorg).map(opcionPersona)}
                  delCliente={getPersonas().filter((p) => p.clienteId === cliente.id).map(opcionPersona)}
                />
                {usuario.rol === "admin" && (
                  <BotonEliminar
                    tipo="proyecto"
                    id={proyecto.id}
                    nombre={`el proyecto "${proyecto.nombre}"`}
                    advertencia="Se borran también sus objetivos, tareas, reuniones, issues, documentos y comentarios."
                    irA={`/clientes/${cliente.id}`}
                  />
                )}
              </>
            )}
          </>
        }
      />

      <Card className="mb-6" size="sm">
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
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
            <p className="text-sm font-medium">
              <EnlacePersona id={proyecto.responsableId} nombre={nombreDe(proyecto.responsableId)} />
            </p>
          </div>
          <div>
            <p className="mb-1 flex items-center gap-1 text-xs text-muted-foreground">
              <AlertTriangleIcon className="size-3" /> Issues abiertos
            </p>
            <p className="text-sm font-medium">{issuesAbiertos.length}</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Avance general</p>
            <BarraProgreso valor={progreso(tareas)} />
          </div>
        </CardContent>
      </Card>

      {carpetas.length > 0 && (
        <div className="-mt-2 mb-6 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Carpetas en Drive:</span>
          {carpetas.map((c) => (
            <a
              key={c.id}
              href={c.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-sm hover:border-brand-teal-light hover:bg-accent"
            >
              <IconoEnlace tipo={c.tipo} className="size-4" />
              {c.nombre}
              {c.visibilidad === "interno" && <LockIcon className="size-3 text-muted-foreground" aria-label="Interno" />}
            </a>
          ))}
        </div>
      )}

      <Tabs defaultValue={pestana}>
        <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <TabsList>
            <TabsTrigger value="objetivos">Objetivos ({objetivos.length})</TabsTrigger>
            <TabsTrigger value="linea">Línea de tiempo ({eventos.length})</TabsTrigger>
            <TabsTrigger value="issues">Issues ({issuesAbiertos.length})</TabsTrigger>
            <TabsTrigger value="documentos">Documentos ({archivos.length})</TabsTrigger>
            <TabsTrigger value="equipo">Equipo ({equipo.length})</TabsTrigger>
          </TabsList>
        </div>

        {/* ---------- Objetivos ---------- */}
        <TabsContent value="objetivos" className="mt-4 space-y-4">
          {editable && (
            <div className="flex justify-end">
              <DialogoNuevoObjetivo proyectoId={proyecto.id} personas={opcionesEquipo} />
            </div>
          )}
          {objetivos.length === 0 && <Vacio>Este proyecto todavía no tiene objetivos.</Vacio>}
          {objetivos.map((o, n) => {
            const tareasObj = tareas.filter((t) => t.objetivoId === o.id);
            const issuesObj = issuesAbiertos.filter((i) => i.objetivoId === o.id);
            const entregables = archivos.filter((a) => a.objetivoId === o.id);
            return (
              <Card key={o.id}>
                <CardHeader>
                  <CardTitle className="flex items-start gap-2 text-base">
                    <TargetIcon className="mt-0.5 size-4 shrink-0 text-brand-teal" />
                    <span>
                      <span className="text-muted-foreground">Objetivo {n + 1}.</span> {o.titulo}
                    </span>
                  </CardTitle>
                  <CardDescription>
                    {o.descripcion && <span className="block">{o.descripcion}</span>}
                    <span className="mt-1 block text-xs">
                      Responsable: {nombreDe(o.responsableId)} · {fecha(o.fechaInicio, true)} → {fecha(o.fechaLimite)}
                    </span>
                  </CardDescription>
                  <CardAction className="flex items-center gap-1">
                    <BarraProgreso valor={progreso(tareasObj)} className="w-36" />
                    {editable && (
                      <>
                        <EditarObjetivo objetivo={o} personas={opcionesEquipo} />
                        <BotonEliminar
                          tipo="objetivo"
                          id={o.id}
                          nombre={`el objetivo "${o.titulo}"`}
                          advertencia="Se borran también sus tareas."
                        />
                      </>
                    )}
                  </CardAction>
                </CardHeader>
                <CardContent className="space-y-4">
                  {issuesObj.length > 0 && (
                    <div className="space-y-2">
                      {issuesObj.map((i) => (
                        <Link
                          key={i.id}
                          href={`/issues/${i.id}`}
                          className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100"
                        >
                          <AlertTriangleIcon className="size-4 shrink-0" />
                          <span className="min-w-0 flex-1 truncate">
                            <span className="font-medium">Bloqueo:</span> {i.titulo}
                          </span>
                          <EstadoIssueBadge estado={i.estado} />
                          <ChevronRightIcon className="size-4" />
                        </Link>
                      ))}
                    </div>
                  )}
                  <div className="grid gap-6 lg:grid-cols-3">
                    <div className="lg:col-span-2">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold">Tareas</h3>
                        <div className="flex gap-1">
                          <DialogoNuevoIssue
                            proyectoId={proyecto.id}
                            tareas={tareasObj.filter((t) => t.estado !== "hecha").map((t) => ({ id: t.id, nombre: t.titulo }))}
                            personas={opcionesEquipo}
                            mostrarVisibilidad={interno}
                            variante="chico"
                          />
                          {editable && (
                            <DialogoNuevaTarea
                              proyectoId={proyecto.id}
                              objetivoId={o.id}
                              contexto={`Objetivo: ${o.titulo}`}
                              personas={opcionesEquipo}
                              mostrarVisibilidad={interno}
                            />
                          )}
                        </div>
                      </div>
                      <ListaTareas tareas={tareasObj} usuario={usuario} editable={editable} personas={opcionesEquipo} />
                    </div>
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-sm font-semibold">Entregables y documentos</h3>
                        <DialogoAgregarEnlace
                          proyectoId={proyecto.id}
                          objetivoId={o.id}
                          categoria="entregable"
                          mostrarVisibilidad={interno}
                          texto="Agregar"
                        />
                      </div>
                      <ListaArchivos archivos={entregables} vacio="Sin documentos todavía." usuario={usuario} editable={editable} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        {/* ---------- Línea de tiempo ---------- */}
        <TabsContent value="linea" className="mt-4 space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">Reuniones, visitas y entregas del proyecto, con sus actas, archivos y tareas.</p>
            {editable && <DialogoNuevoEvento proyectoId={proyecto.id} personas={opcionesEquipo} mostrarVisibilidad={interno} />}
          </div>
          {eventos.length === 0 ? (
            <Vacio>Todavía no hay nada registrado.</Vacio>
          ) : (
            <LineaDeTiempo
              eventos={eventos}
              usuario={usuario}
              editable={editable}
              proyectoId={proyecto.id}
              opcionesEquipo={opcionesEquipo}
            />
          )}
        </TabsContent>

        {/* ---------- Issues ---------- */}
        <TabsContent value="issues" className="mt-4 space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Problemas que bloquean el avance. Se definen con evidencia, se analizan con 5 porqués y se resuelven con tareas.
            </p>
            <DialogoNuevoIssue proyectoId={proyecto.id} tareas={opcionesTareas} personas={opcionesEquipo} mostrarVisibilidad={interno} />
          </div>
          {issues.length === 0 ? (
            <Vacio>No hay issues. ¡Bien!</Vacio>
          ) : (
            <ul className="space-y-3">
              {issues.map((i) => {
                const evidencias = archivos.filter((a) => a.issueId === i.id).length;
                const avisos = avisosDefinicion(i.definicion, evidencias);
                const bloquea = i.tareaBloqueadaId ? tareas.find((t) => t.id === i.tareaBloqueadaId) : undefined;
                return (
                  <li key={i.id}>
                    <Link href={`/issues/${i.id}`} className="group block rounded-xl">
                      <Card size="sm" className="transition-shadow group-hover:shadow-md">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2 text-base">
                            <AlertTriangleIcon className="size-4 shrink-0 text-amber-600" />
                            {i.titulo}
                          </CardTitle>
                          <CardDescription>
                            {bloquea ? `Bloquea: ${bloquea.titulo} · ` : ""}Responsable: {nombreDe(i.responsableId)} · {fecha(i.fecha, true)}
                          </CardDescription>
                          <CardAction className="flex gap-2">
                            <VisibilidadBadge visibilidad={i.visibilidad} />
                            <EstadoIssueBadge estado={i.estado} />
                          </CardAction>
                        </CardHeader>
                        <CardContent className="flex flex-wrap gap-2 text-xs">
                          <PasoIssue hecho={avisos.length === 0} texto="Problema definido" />
                          <PasoIssue hecho={evidencias > 0} texto={`Evidencia (${evidencias})`} />
                          <PasoIssue hecho={i.porques.length > 0} texto={`5 porqués (${i.porques.length})`} />
                          <PasoIssue hecho={!!i.causaRaiz} texto="Causa raíz" />
                          <PasoIssue hecho={tareas.some((t) => t.issueId === i.id)} texto="Acciones" />
                        </CardContent>
                      </Card>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>

        {/* ---------- Documentos ---------- */}
        <TabsContent value="documentos" className="mt-4 space-y-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              {interno
                ? "Enlaces a los documentos del proyecto en Drive, ordenados por tipo. Los marcados como Interno no los ve el cliente."
                : "Enlaces a los documentos compartidos del proyecto."}
            </p>
            <div className="flex gap-2">
              {editable && (
                <DialogoAgregarEnlace
                  proyectoId={proyecto.id}
                  categoria="carpeta"
                  categorias={["carpeta"]}
                  mostrarVisibilidad={interno}
                  texto="Agregar carpeta"
                />
              )}
              <DialogoAgregarEnlace proyectoId={proyecto.id} mostrarVisibilidad={interno} variante="default" texto="Agregar documento" />
            </div>
          </div>
          {(Object.keys(CATEGORIA_ARCHIVO_LABEL) as CategoriaArchivo[]).map((cat) => {
            const lista = archivos.filter((a) => a.categoria === cat);
            if (lista.length === 0) return null;
            return (
              <section key={cat}>
                <h3 className="mb-2 text-sm font-semibold">
                  {CATEGORIA_ARCHIVO_LABEL[cat]} <span className="font-normal text-muted-foreground">({lista.length})</span>
                </h3>
                <ListaArchivos archivos={lista} mostrarCategoria={false} usuario={usuario} editable={editable} />
              </section>
            );
          })}
          {archivos.length === 0 && <Vacio>No hay documentos cargados.</Vacio>}
        </TabsContent>

        {/* ---------- Equipo ---------- */}
        <TabsContent value="equipo" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {[
              { titulo: "Equipo BIORG", lista: equipo.filter(esBiorg) },
              { titulo: `Equipo de ${cliente.nombre}`, lista: equipo.filter((p) => !esBiorg(p)) },
            ].map((g) => (
              <Card key={g.titulo}>
                <CardHeader>
                  <CardTitle>{g.titulo}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {g.lista.map((p) => (
                      <PersonaFila
                        key={p.id}
                        persona={p}
                        rol={proyecto.rolesEquipo?.[p.id] ?? (p.id === proyecto.responsableId ? "Responsable del proyecto" : undefined)}
                        agenda={p.id !== usuario.id ? agendaDe(usuario, p.id) : undefined}
                        ausencia={ausenciaCercana(usuario, p.id)}
                      />
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}

function PasoIssue({ hecho, texto }: { hecho: boolean; texto: string }) {
  return (
    <span
      className={
        hecho
          ? "rounded-full bg-accent px-2 py-0.5 font-medium text-brand-teal-dark"
          : "rounded-full border border-dashed px-2 py-0.5 text-muted-foreground"
      }
    >
      {hecho ? "✓ " : ""}
      {texto}
    </span>
  );
}

function PersonaFila({ persona, rol, agenda, ausencia }: { persona: Persona; rol?: string; agenda?: string; ausencia?: Ausencia }) {
  return (
    <li className="flex items-center gap-3">
      <AvatarPersona nombre={persona.nombre} emoji={persona.emoji} color={persona.color} className="size-9" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          <EnlacePersona id={persona.id} nombre={persona.nombre} />
          {rol && <span className="ml-2 text-xs font-normal text-brand-teal-dark">{rol}</span>}
        </p>
        <p className="truncate text-xs text-muted-foreground">{[persona.puesto, ROL_LABEL[persona.rol]].filter(Boolean).join(" · ")}</p>
        {ausencia && <AvisoAusencia ausencia={ausencia} hoy={hoyISO()} />}
      </div>
      {agenda && <BotonReservar url={agenda} nombre={persona.nombre} compacto />}
    </li>
  );
}

function LineaDeTiempo({
  eventos,
  usuario,
  editable,
  proyectoId,
  opcionesEquipo,
}: {
  eventos: Evento[];
  usuario: Persona;
  editable: boolean;
  proyectoId: string;
  opcionesEquipo: OpcionPersona[];
}) {
  const hoy = hoyISO();
  const proximos = eventos.filter((e) => e.fecha >= hoy).reverse();
  const pasados = eventos.filter((e) => e.fecha < hoy);

  return (
    <div className="space-y-8">
      {[
        { titulo: "Próximos", lista: proximos },
        { titulo: "Historial", lista: pasados },
      ].map(
        (g) =>
          g.lista.length > 0 && (
            <section key={g.titulo}>
              <h3 className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">{g.titulo}</h3>
              <ol className="relative space-y-4 border-l-2 border-border pl-6">
                {g.lista.map((e) => {
                  const Icono = ICONO_EVENTO[e.tipo];
                  const archivos = getArchivos(usuario, { eventoId: e.id });
                  const tareas = filtrarTareas(usuario, { eventoId: e.id });
                  const nComentarios = getComentarios(usuario, "evento", e.id).length;
                  return (
                    <li key={e.id} className="relative">
                      <span className="absolute top-3 -left-[37px] flex size-6 items-center justify-center rounded-full border-2 border-background bg-brand-teal text-white">
                        <Icono className="size-3" />
                      </span>
                      <Card size="sm">
                        <CardHeader>
                          <CardDescription className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-brand-teal-dark">{fecha(e.fecha)}</span>
                            <Badge variant="secondary">{TIPO_EVENTO_LABEL[e.tipo]}</Badge>
                            <VisibilidadBadge visibilidad={e.visibilidad} />
                          </CardDescription>
                          <CardTitle className="text-base">{e.titulo}</CardTitle>
                          <CardAction className="flex items-center gap-2">
                            <span className="hidden -space-x-2 sm:flex">
                              {e.participanteIds.slice(0, 5).map((pid) => (
                                <AvatarPersona key={pid} {...avatarDe(pid)} className="ring-2 ring-card" />
                              ))}
                            </span>
                            {editable && (
                              <span className="flex">
                                <EditarEvento evento={e} personas={opcionesEquipo} mostrarVisibilidad={esBiorg(usuario)} />
                                <BotonEliminar
                                  tipo="evento"
                                  id={e.id}
                                  nombre={`"${e.titulo}"`}
                                  advertencia="Sus tareas y documentos quedan en el proyecto, sin vínculo a este registro."
                                />
                              </span>
                            )}
                          </CardAction>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          {e.resumen ? (
                            <p className="flex gap-2 text-sm">
                              <ClipboardListIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                              <span>{e.resumen}</span>
                            </p>
                          ) : (
                            <p className="text-sm text-muted-foreground italic">Sin acta todavía.</p>
                          )}
                          {e.participanteIds.length > 0 && (
                            <p className="flex items-center gap-2 text-xs text-muted-foreground">
                              <HandshakeIcon className="size-3.5" />
                              {e.participanteIds.map(nombreDe).join(", ")}
                            </p>
                          )}
                          <div className="grid gap-4 md:grid-cols-2">
                            <div>
                              <div className="mb-2 flex items-center justify-between">
                                <h4 className="text-xs font-semibold text-muted-foreground uppercase">Documentos</h4>
                                <DialogoAgregarEnlace
                                  proyectoId={proyectoId}
                                  eventoId={e.id}
                                  categoria="acta"
                                  mostrarVisibilidad={esBiorg(usuario)}
                                  texto="Agregar"
                                />
                              </div>
                              <ListaArchivos archivos={archivos} vacio="Sin documentos." usuario={usuario} editable={editable} />
                            </div>
                            <div>
                              <div className="mb-2 flex items-center justify-between">
                                <h4 className="text-xs font-semibold text-muted-foreground uppercase">Tareas que surgieron</h4>
                                {editable && (
                                  <DialogoNuevaTarea
                                    proyectoId={proyectoId}
                                    eventoId={e.id}
                                    contexto={`Surge de: ${e.titulo}`}
                                    personas={opcionesEquipo}
                                    mostrarVisibilidad={esBiorg(usuario)}
                                    textoBoton="Agregar"
                                  />
                                )}
                              </div>
                              <ListaTareas tareas={tareas} usuario={usuario} editable={editable} personas={opcionesEquipo} vacio="Sin tareas." />
                            </div>
                          </div>
                          <details className="group rounded-lg border bg-muted/30 p-3 open:bg-background">
                            <summary className="cursor-pointer text-sm font-medium text-muted-foreground select-none">
                              Comentarios ({nComentarios})
                            </summary>
                            <div className="mt-3">
                              <Comentarios entidad="evento" entidadId={e.id} visibilidad={e.visibilidad} usuario={usuario} />
                            </div>
                          </details>
                        </CardContent>
                      </Card>
                    </li>
                  );
                })}
              </ol>
            </section>
          ),
      )}
    </div>
  );
}
