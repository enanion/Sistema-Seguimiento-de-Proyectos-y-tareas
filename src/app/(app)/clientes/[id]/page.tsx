import { notFound } from "next/navigation";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AvatarPersona, Encabezado, Vacio } from "@/components/comunes";
import { TarjetaProyecto } from "@/components/tarjeta-proyecto";
import { DialogoNuevaPersona, DialogoProyecto } from "@/components/formularios-admin";
import { BotonEnlaceAcceso } from "@/components/enlace-acceso";
import { BotonEliminar, EditarCliente, EditarPersona } from "@/components/edicion";
import { BotonReservar, EnlacePersona } from "@/components/contacto";
import {
  agendaDe,
  getCliente,
  getPersonas,
  getProyectosVisibles,
  getUsuarioActual,
  opcionPersona,
  puedeCrearProyecto,
  puedeGestionarCliente,
} from "@/lib/datos";
import { ROL_LABEL, esBiorg, type Persona } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/clientes/[id]">) {
  const c = await getCliente((await params).id);
  return { title: c?.nombre ?? "Cliente" };
}

function FilaPersona({
  persona,
  mostrarEmail,
  usuarioId,
  agenda,
}: {
  persona: Persona;
  mostrarEmail: boolean;
  usuarioId: string;
  agenda?: string;
}) {
  return (
    <li className="flex items-center gap-3">
      <AvatarPersona nombre={persona.nombre} emoji={persona.emoji} color={persona.color} className="size-8" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          <EnlacePersona id={persona.id} nombre={persona.nombre} />
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {[persona.puesto, ROL_LABEL[persona.rol]].filter(Boolean).join(" · ")}
        </p>
        {mostrarEmail && <p className="truncate text-xs text-muted-foreground">{persona.email}</p>}
      </div>
      {agenda && <BotonReservar url={agenda} nombre={persona.nombre} compacto />}
      {mostrarEmail && (
        <div className="flex shrink-0">
          <BotonEnlaceAcceso personaId={persona.id} nombre={persona.nombre} />
          <EditarPersona persona={persona} esUnoMismo={persona.id === usuarioId} />
          {persona.id !== usuarioId && (
            <BotonEliminar
              tipo="persona"
              id={persona.id}
              nombre={persona.nombre}
              advertencia="Ya no va a poder entrar a la plataforma. Sus tareas quedan sin responsable."
            />
          )}
        </div>
      )}
    </li>
  );
}

export default async function ClientePage({ params }: PageProps<"/clientes/[id]">) {
  const { id } = await params;
  const [usuario, cliente] = await Promise.all([getUsuarioActual(), getCliente(id)]);
  if (!cliente) notFound();

  const proyectos = await getProyectosVisibles(cliente.id);
  const todas = getPersonas();
  const personas = todas.filter((p) => p.clienteId === cliente.id);
  const idsEnProyectos = new Set(proyectos.flatMap((p) => p.participanteIds));
  const consultores = todas.filter((p) => esBiorg(p) && idsEnProyectos.has(p.id));
  const gestiona = puedeGestionarCliente(usuario, cliente.id);
  const creaProyectos = puedeCrearProyecto(usuario, cliente.id);

  return (
    <>
      <Encabezado
        antetitulo={cliente.rubro || "Cliente"}
        titulo={cliente.nombre}
        acciones={
          <>
            {usuario.rol === "admin" && <EditarCliente cliente={cliente} />}
            {usuario.rol === "admin" && proyectos.length === 0 && personas.length === 0 && (
              <BotonEliminar tipo="cliente" id={cliente.id} nombre={`el cliente "${cliente.nombre}"`} irA="/clientes" />
            )}
            {creaProyectos && (
              <DialogoProyecto
                clienteId={cliente.id}
                nombreCliente={cliente.nombre}
                biorg={todas.filter(esBiorg).map(opcionPersona)}
                delCliente={personas.map(opcionPersona)}
              />
            )}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="mb-3 text-lg font-semibold">Proyectos</h2>
          {proyectos.length === 0 ? (
            <Vacio>
              {creaProyectos
                ? "Este cliente todavía no tiene proyectos. Creá el primero con el botón “Nuevo proyecto”."
                : "No hay proyectos visibles para vos en este cliente."}
            </Vacio>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {proyectos.map((p) => (
                <TarjetaProyecto key={p.id} proyecto={p} mostrarCliente={false} />
              ))}
            </div>
          )}
        </section>
        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Personas</CardTitle>
              <CardDescription>Equipo del cliente ({personas.length})</CardDescription>
              {gestiona && (
                <CardAction>
                  <DialogoNuevaPersona
                    clienteId={cliente.id}
                    roles={["directivo", "integrante"]}
                    titulo={`Agregar persona a ${cliente.nombre}`}
                  />
                </CardAction>
              )}
            </CardHeader>
            <CardContent>
              {personas.length === 0 ? (
                <p className="text-sm text-muted-foreground">Todavía no hay personas cargadas.</p>
              ) : (
                <ul className="space-y-3">
                  {personas.map((p) => (
                    <FilaPersona key={p.id} persona={p} mostrarEmail={gestiona} usuarioId={usuario.id} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          {consultores.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Consultores BIORG</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {consultores.map((p) => (
                    <FilaPersona
                      key={p.id}
                      persona={p}
                      mostrarEmail={false}
                      usuarioId={usuario.id}
                      agenda={p.id !== usuario.id ? agendaDe(usuario, p.id) : undefined}
                    />
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </>
  );
}
