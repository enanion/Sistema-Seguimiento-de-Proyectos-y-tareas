import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ActivityIcon,
  CheckIcon,
  BriefcaseBusinessIcon,
  CalendarOffIcon,
  ChevronRightIcon,
  FileTextIcon,
  FolderKanbanIcon,
  GlobeIcon,
  ListChecksIcon,
  LockIcon,
  MailIcon,
  MessageCircleIcon,
  MessageSquareIcon,
  PhoneIcon,
  ReceiptTextIcon,
  CalendarClockIcon,
  InfoIcon,
  UsersIcon,
} from "lucide-react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AvatarPersona, Encabezado, EstadoProyectoBadge, EstadoTareaBadge, VisibilidadBadge } from "@/components/comunes";
import { IconoEnlace } from "@/components/bloques";
import { BotonEliminar } from "@/components/edicion";
import {
  BotonCopiar,
  DialogoAusencia,
  DialogoCalendario,
  DialogoDatoPersona,
  DialogoHorario,
  FormNotaPersona,
} from "@/components/ficha-persona";
import { leerHorario, textoHorario } from "@/lib/horario";
import { BotonEmail, BotonReservar, BotonWhatsapp, enlaceWhatsapp, textoAusencia } from "@/components/contacto";
import {
  agendaDe,
  avatarDe,
  cargaDeTrabajo,
  getActividad,
  getAusencias,
  getClienteSinControl,
  getDatosPersona,
  getNotasPersona,
  getPersonaVisible,
  getProyectosDePersona,
  getProyectoSinControl,
  getUsuarioActual,
  nombreDe,
  puedeVerNotas,
  puedeVerProyecto,
} from "@/lib/datos";
import { fecha, fechaHora, hoyISO, tipoDeEnlace } from "@/lib/formato";
import { ROL_LABEL, TIPO_DATO_LABEL, esBiorg, type DatoPersona, type TipoDatoPersona } from "@/lib/types";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/personas/[id]">) {
  const p = await getPersonaVisible((await params).id);
  return { title: p?.nombre ?? "Persona" };
}

const ICONO_DATO: Partial<Record<TipoDatoPersona, typeof GlobeIcon>> = {
  agenda: CalendarClockIcon,
  linkedin: BriefcaseBusinessIcon,
  whatsapp: MessageCircleIcon,
  telefono: PhoneIcon,
  web: GlobeIcon,
  otro: InfoIcon,
};

const TIPOS_CONTACTO: TipoDatoPersona[] = ["agenda", "linkedin", "whatsapp", "telefono", "web", "otro"];

/** Cómo se abre cada dato: enlaces en una pestaña nueva, WhatsApp con wa.me, teléfonos con tel:. */
function hrefDato(d: DatoPersona): string | undefined {
  if (d.tipo === "whatsapp") return enlaceWhatsapp(d.valor);
  if (d.tipo === "telefono") return `tel:${d.valor.replace(/[^\d+]/g, "")}`;
  if (d.valor.startsWith("https://")) return d.valor;
  return undefined;
}

/** Marca chica para los datos que solo ve el equipo BIORG. */
function SoloBiorg() {
  return (
    <span className="inline-flex items-center gap-0.5 font-medium text-brand-navy dark:text-foreground" title="Solo lo ve el equipo BIORG">
      <LockIcon className="size-3" /> Solo BIORG
    </span>
  );
}

/** Texto a mostrar para un enlace: sin "https://" ni "www." para que se lea mejor. */
const enlaceLegible = (url: string) => url.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");

export default async function PersonaPage({ params }: PageProps<"/personas/[id]">) {
  const { id } = await params;
  const [usuario, persona] = await Promise.all([getUsuarioActual(), getPersonaVisible(id)]);
  if (!persona) notFound();

  const propia = persona.id === usuario.id;
  const usuarioBiorg = esBiorg(usuario);
  const hoy = hoyISO();
  const cliente = persona.clienteId ? getClienteSinControl(persona.clienteId) : undefined;
  const datos = getDatosPersona(usuario, persona.id);
  const deTipo = (...tipos: TipoDatoPersona[]) => datos.filter((d) => tipos.includes(d.tipo));
  const presentacion = deTipo("presentacion");
  const contacto = deTipo(...TIPOS_CONTACTO).sort((a, b) => TIPOS_CONTACTO.indexOf(a.tipo) - TIPOS_CONTACTO.indexOf(b.tipo));
  const facturacion = deTipo("facturacion");
  const documentos = deTipo("documento");
  const agenda = agendaDe(usuario, persona.id);
  const whatsapp = deTipo("whatsapp")[0]?.valor;
  const ausencias = getAusencias(usuario, persona.id);
  const datoHorario = deTipo("horario")[0];
  const horario = leerHorario(datoHorario?.valor);
  const calendarios = deTipo("calendario"); // solo llegan en la ficha propia
  const ausenciaActual = ausencias.find((a) => a.desde <= hoy);
  const verNotas = puedeVerNotas(usuario, persona);
  const notas = verNotas ? getNotasPersona(usuario, persona.id) : [];

  const proyectos = getProyectosDePersona(persona.id)
    .filter((p) => puedeVerProyecto(usuario, p))
    .sort((a, b) => Number(a.estado === "finalizado") - Number(b.estado === "finalizado") || a.nombre.localeCompare(b.nombre));
  const carga = cargaDeTrabajo(usuario, persona.id);
  const actividad = getActividad(usuario, persona.id);

  // Acciones de edición (solo en la ficha propia).
  const editar = (d: DatoPersona) =>
    propia && (
      <span className="flex shrink-0">
        <DialogoDatoPersona dato={d} esBiorg={usuarioBiorg} />
        <BotonEliminar tipo="dato_persona" id={d.id} nombre={`"${d.etiqueta || TIPO_DATO_LABEL[d.tipo]}"`} />
      </span>
    );

  return (
    <>
      <Encabezado
        antetitulo={
          cliente ? (
            <Link href={`/clientes/${cliente.id}`} className="hover:underline">
              {cliente.nombre}
            </Link>
          ) : (
            "Equipo BIORG"
          )
        }
        titulo={persona.nombre}
        avatar={<AvatarPersona nombre={persona.nombre} emoji={persona.emoji} color={persona.color} className="size-16 text-3xl" />}
        bajada={[persona.puesto, ROL_LABEL[persona.rol]].filter(Boolean).join(" · ")}
        acciones={
          <div className="flex flex-wrap gap-2">
            {agenda && !propia && <BotonReservar url={agenda} nombre={persona.nombre} />}
            {whatsapp && !propia && <BotonWhatsapp numero={whatsapp} />}
            {!propia && <BotonEmail email={persona.email} />}
            {propia && <DialogoDatoPersona esBiorg={usuarioBiorg} texto="Agregar a mi ficha" variante="default" />}
          </div>
        }
      />

      {ausenciaActual && (
        <p className="-mt-2 mb-6 flex items-center gap-2 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-900 dark:border-violet-900 dark:bg-violet-950 dark:text-violet-100">
          <CalendarOffIcon className="size-4 shrink-0" />
          {textoAusencia(ausenciaActual, hoy)}
        </p>
      )}
      {propia && (
        <p className="-mt-2 mb-6 rounded-lg bg-accent/60 px-3 py-2 text-sm text-brand-navy dark:text-foreground">
          Esta es tu ficha: solo vos la podés cambiar. Lo que cargues lo ven las personas con las que trabajás; lo marcado como{" "}
          <LockIcon className="inline size-3" aria-hidden /> “Solo BIORG”, solo el equipo de BIORG.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {(presentacion.length > 0 || propia) && (
            <Card>
              <CardHeader>
                <CardTitle>Sobre {propia ? "mí" : persona.nombre.split(" ")[0]}</CardTitle>
                {propia && presentacion.length === 0 && (
                  <CardAction>
                    <DialogoDatoPersona tipos={["presentacion"]} esBiorg={usuarioBiorg} />
                  </CardAction>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                {presentacion.length === 0 && (
                  <p className="text-sm text-muted-foreground">Contá en pocas líneas qué hacés y en qué te especializás.</p>
                )}
                {presentacion.map((d) => (
                  <div key={d.id} className="flex items-start gap-2">
                    <p className="flex-1 text-sm whitespace-pre-line">{d.valor}</p>
                    <VisibilidadBadge visibilidad={d.visibilidad} />
                    {editar(d)}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FolderKanbanIcon className="size-4 text-brand-teal" /> Proyectos
              </CardTitle>
              <CardDescription>
                {proyectos.length === 0
                  ? "No participa en ningún proyecto que puedas ver."
                  : `Participa en ${proyectos.length} ${proyectos.length === 1 ? "proyecto" : "proyectos"}${usuario.rol === "admin" ? "" : " que podés ver"}.`}
              </CardDescription>
            </CardHeader>
            {proyectos.length > 0 && (
              <CardContent>
                <ul className="divide-y rounded-lg border bg-background">
                  {proyectos.map((p) => {
                    const rol = p.rolesEquipo?.[persona.id] ?? (p.responsableId === persona.id ? "Responsable del proyecto" : undefined);
                    return (
                      <li key={p.id}>
                        <Link href={`/proyectos/${p.id}`} className="group flex items-center gap-3 px-3 py-2.5 hover:bg-muted/60">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium group-hover:underline">{p.nombre}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {[getClienteSinControl(p.clienteId)?.nombre, rol].filter(Boolean).join(" · ")}
                            </p>
                          </div>
                          <EstadoProyectoBadge estado={p.estado} />
                          <ChevronRightIcon className="size-4 text-muted-foreground" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            )}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ListChecksIcon className="size-4 text-brand-teal" /> Carga de trabajo
              </CardTitle>
              <CardDescription>Tareas a cargo{usuario.rol === "admin" ? "" : ", en los proyectos que podés ver"}.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { titulo: "Pendientes", valor: carga.pendientes, color: "" },
                  { titulo: "En curso", valor: carga.enCurso, color: "text-amber-700 dark:text-amber-300" },
                  { titulo: "Vencidas", valor: carga.vencidas, color: carga.vencidas ? "text-red-700 dark:text-red-300" : "" },
                  { titulo: "Hechas", valor: carga.hechas, color: "text-brand-teal-dark" },
                ].map((c) => (
                  <div key={c.titulo} className="rounded-lg border bg-background p-3">
                    <p className="text-xs text-muted-foreground">{c.titulo}</p>
                    <p className={cn("text-2xl font-bold tabular-nums", c.color)}>{c.valor}</p>
                  </div>
                ))}
              </div>
              {carga.abiertas.length > 0 && (
                <ul className="divide-y rounded-lg border bg-background">
                  {carga.abiertas.slice(0, 8).map((t) => (
                    <li key={t.id}>
                      <Link
                        href={t.issueId ? `/issues/${t.issueId}` : `/proyectos/${t.proyectoId}`}
                        className="flex items-center gap-3 px-3 py-2 hover:bg-muted/60"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{t.titulo}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {getProyectoSinControl(t.proyectoId)?.nombre} · {fecha(t.fechaLimite, true)}
                          </p>
                        </div>
                        <VisibilidadBadge visibilidad={t.visibilidad} className="hidden sm:inline-flex" />
                        <EstadoTareaBadge estado={t.estado} fechaLimite={t.fechaLimite} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {carga.abiertas.length > 8 && (
                <p className="text-xs text-muted-foreground">Y {carga.abiertas.length - 8} tareas abiertas más.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ActivityIcon className="size-4 text-brand-teal" /> Actividad reciente
              </CardTitle>
            </CardHeader>
            <CardContent>
              {actividad.length === 0 ? (
                <p className="text-sm text-muted-foreground">Todavía no hay actividad para mostrar.</p>
              ) : (
                <ol className="space-y-3">
                  {actividad.map((a) => {
                    const Icono = a.tipo === "reunion" ? UsersIcon : a.tipo === "documento" ? FileTextIcon : MessageSquareIcon;
                    return (
                      <li key={a.tipo + a.id}>
                        <Link href={a.href} className="group flex items-start gap-3">
                          <Icono className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm group-hover:underline">{a.texto}</p>
                            <p className="text-xs text-muted-foreground">
                              {a.proyecto} · {fecha(a.fecha, true)}
                            </p>
                          </div>
                          <VisibilidadBadge visibilidad={a.visibilidad} />
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Contacto</CardTitle>
              {propia && (
                <CardAction>
                  <DialogoDatoPersona tipos={TIPOS_CONTACTO} esBiorg={usuarioBiorg} />
                </CardAction>
              )}
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                <li className="flex items-center gap-3">
                  <MailIcon className="size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground">Email</p>
                    <a href={`mailto:${persona.email}`} className="block truncate text-sm hover:underline">
                      {persona.email}
                    </a>
                  </div>
                </li>
                {contacto.map((d) => {
                  const Icono = ICONO_DATO[d.tipo] ?? InfoIcon;
                  const href = hrefDato(d);
                  const valor = d.valor.startsWith("https://") ? enlaceLegible(d.valor) : d.valor;
                  return (
                    <li key={d.id} className="flex items-center gap-3">
                      <Icono className="size-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          {d.etiqueta || TIPO_DATO_LABEL[d.tipo]}
                          {d.visibilidad === "interno" && <SoloBiorg />}
                        </p>
                        {href ? (
                          <a href={href} target="_blank" rel="noopener noreferrer" className="block truncate text-sm hover:underline" title={d.valor}>
                            {valor}
                          </a>
                        ) : (
                          <p className="text-sm break-words whitespace-pre-line">{valor}</p>
                        )}
                      </div>
                      {editar(d)}
                    </li>
                  );
                })}
              </ul>
              {propia && !agenda && (
                <p className="mt-4 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
                  Sumá tu enlace de agenda (Calendly, Google Calendar…) y aparece el botón “Reservar reunión” en tu ficha y en tus proyectos.
                </p>
              )}
            </CardContent>
          </Card>

          {(facturacion.length > 0 || propia) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ReceiptTextIcon className="size-4 text-brand-teal" /> Datos para facturar
                </CardTitle>
                {propia && (
                  <CardAction>
                    <DialogoDatoPersona tipos={["facturacion"]} esBiorg={usuarioBiorg} />
                  </CardAction>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                {facturacion.length === 0 && (
                  <p className="text-sm text-muted-foreground">Razón social, CUIT, condición frente al IVA, CBU o alias.</p>
                )}
                {facturacion.map((d) => (
                  <div key={d.id} className="rounded-lg border bg-background p-3">
                    <div className="mb-1 flex items-center gap-2">
                      <p className="flex-1 text-xs text-muted-foreground">{d.etiqueta || "Datos"}</p>
                      <VisibilidadBadge visibilidad={d.visibilidad} />
                      <BotonCopiar texto={d.valor} etiqueta="Copiar los datos" />
                      {editar(d)}
                    </div>
                    <p className="font-mono text-sm break-words whitespace-pre-line">{d.valor}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {(documentos.length > 0 || propia) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileTextIcon className="size-4 text-brand-teal" /> Documentos
                </CardTitle>
                {propia && (
                  <CardAction>
                    <DialogoDatoPersona tipos={["documento"]} esBiorg={usuarioBiorg} />
                  </CardAction>
                )}
              </CardHeader>
              <CardContent>
                {documentos.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Enlaces a tus documentos en Drive: CV, constancia de CUIT, presentación…</p>
                ) : (
                  <ul className="divide-y rounded-lg border bg-background">
                    {documentos.map((d) => (
                      <li key={d.id} className="flex items-center">
                        <a
                          href={d.valor}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 hover:bg-muted/60"
                          title={d.valor}
                        >
                          <IconoEnlace tipo={tipoDeEnlace(d.valor)} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium group-hover:underline">{d.etiqueta}</p>
                            <p className="text-xs text-muted-foreground">{fecha(d.fecha)}</p>
                          </div>
                          <VisibilidadBadge visibilidad={d.visibilidad} />
                        </a>
                        {propia && <span className="pr-2">{editar(d)}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}

          {(ausencias.length > 0 || horario || propia) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarClockIcon className="size-4 text-brand-teal" /> Disponibilidad
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <section>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-muted-foreground uppercase">Horario de reuniones</h3>
                    {propia && <DialogoHorario horario={horario} />}
                  </div>
                  <p className="text-sm">
                    {horario ? textoHorario(horario) : propia ? "Todavía no lo cargaste. Mientras tanto se usa lunes a viernes, de 9 a 18 h." : "No lo cargó."}
                  </p>
                </section>

                {propia && (
                  <section>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-muted-foreground uppercase">Calendarios conectados</h3>
                      <DialogoCalendario />
                    </div>
                    {calendarios.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Conectá tu calendario para que, al buscar horario para una reunión, se tenga en cuenta cuándo estás ocupado.
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {calendarios.map((c) => (
                          <li key={c.id} className="flex items-center gap-2 text-sm">
                            <CheckIcon className="size-4 shrink-0 text-brand-teal" />
                            <span className="min-w-0 flex-1 truncate" title={c.valor}>
                              {c.etiqueta || "Calendario"}
                            </span>
                            <BotonEliminar tipo="dato_persona" id={c.id} nombre={`el calendario "${c.etiqueta || "Calendario"}"`} advertencia="Se desconecta de la plataforma; tu calendario no se toca." />
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-2 text-xs text-muted-foreground">
                      <LockIcon className="inline size-3" aria-hidden /> Solo vos ves esta lista. Los demás solo ven si estás libre u ocupado al buscar horario.
                    </p>
                  </section>
                )}

                <section>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-muted-foreground uppercase">Ausencias</h3>
                    {propia && <DialogoAusencia esBiorg={usuarioBiorg} />}
                  </div>
                  {ausencias.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{propia ? "Cargá tus vacaciones o licencias para que el equipo lo sepa." : "Sin ausencias próximas."}</p>
                  ) : (
                    <ul className="space-y-2">
                      {ausencias.map((a) => (
                        <li key={a.id} className="flex items-center gap-2 text-sm">
                          <span className={cn("min-w-0 flex-1", a.desde <= hoy && "font-medium text-violet-800 dark:text-violet-200")}>
                            {fecha(a.desde, true)}
                            {a.hasta !== a.desde && ` → ${fecha(a.hasta, true)}`}
                            {a.motivo && <span className="text-muted-foreground"> · {a.motivo}</span>}
                          </span>
                          <VisibilidadBadge visibilidad={a.visibilidad} />
                          {propia && <BotonEliminar tipo="ausencia" id={a.id} nombre="esta ausencia" />}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </CardContent>
            </Card>
          )}

          {verNotas && (
            <Card className="border-dashed border-brand-navy/25 bg-brand-navy/[0.02]">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <LockIcon className="size-4" /> Notas internas
                </CardTitle>
                <CardDescription>
                  Solo las ve el equipo BIORG. {esBiorg(persona) ? `${persona.nombre.split(" ")[0]} no las ve.` : "Nunca las ve la gente del cliente."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {notas.length > 0 && (
                  <ul className="space-y-3">
                    {notas.map((n) => (
                      <li key={n.id} className="flex gap-3 rounded-lg border bg-background p-3">
                        <AvatarPersona {...avatarDe(n.autorId)} />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">{nombreDe(n.autorId)}</span> · {fechaHora(n.fecha)}
                          </p>
                          <p className="mt-1 text-sm whitespace-pre-line">{n.texto}</p>
                        </div>
                        {(n.autorId === usuario.id || usuario.rol === "admin") && (
                          <BotonEliminar tipo="nota_persona" id={n.id} nombre="esta nota" />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <FormNotaPersona personaId={persona.id} />
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </>
  );
}
