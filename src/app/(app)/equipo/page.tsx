import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AvatarPersona, Encabezado } from "@/components/comunes";
import { DialogoNuevaPersona } from "@/components/formularios-admin";
import { BotonEnlaceAcceso } from "@/components/enlace-acceso";
import { BotonEliminar, EditarPersona } from "@/components/edicion";
import { AvisoAusencia, BotonReservar } from "@/components/contacto";
import {
  agendaDe,
  ausenciaCercana,
  cargaDeTrabajo,
  getPersonas,
  getProyectosDePersona,
  getUsuarioActual,
  puedeVerProyecto,
} from "@/lib/datos";
import { hoyISO } from "@/lib/formato";
import { ROL_LABEL, esBiorg } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Equipo BIORG" };

export default async function EquipoPage() {
  const usuario = await getUsuarioActual();
  if (!esBiorg(usuario)) notFound();
  const admin = usuario.rol === "admin";
  const equipo = getPersonas().filter(esBiorg);
  const hoy = hoyISO();

  return (
    <>
      <Encabezado
        antetitulo={admin ? "Administración" : "Equipo"}
        titulo="Equipo BIORG"
        bajada="Consultores y administradores: en qué proyectos trabaja cada uno y cuántas tareas tiene abiertas."
      />
      <Card>
        <CardHeader>
          <CardTitle>Personas ({equipo.length})</CardTitle>
          <CardDescription>
            Tocá un nombre para ver su ficha.
            {admin && " Para sumar a alguien a un proyecto, editá el equipo desde la página del proyecto."}
            {!admin && " Las tareas y proyectos que se cuentan son los que vos podés ver."}
          </CardDescription>
          {admin && (
            <CardAction>
              <DialogoNuevaPersona roles={["admin", "consultor"]} titulo="Agregar persona al equipo BIORG" />
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {equipo.map((p) => {
              const proyectos = getProyectosDePersona(p.id).filter((x) => puedeVerProyecto(usuario, x));
              const activos = proyectos.filter((x) => x.estado !== "finalizado");
              const finalizados = proyectos.length - activos.length;
              const carga = cargaDeTrabajo(usuario, p.id);
              const abiertas = carga.pendientes + carga.enCurso;
              const ausencia = ausenciaCercana(usuario, p.id);
              const agenda = agendaDe(usuario, p.id);
              return (
                <li key={p.id} className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center">
                  <div className="flex min-w-0 items-center gap-3 lg:w-72 lg:shrink-0">
                    <AvatarPersona nombre={p.nombre} emoji={p.emoji} color={p.color} className="size-9" />
                    <div className="min-w-0">
                      <Link href={`/personas/${p.id}`} className="block truncate font-medium hover:underline">
                        {p.nombre}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">{[p.puesto, ROL_LABEL[p.rol]].filter(Boolean).join(" · ")}</p>
                      {ausencia && <AvisoAusencia ausencia={ausencia} hoy={hoy} />}
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                    {activos.length === 0 && <span className="text-xs text-muted-foreground">Sin proyectos activos</span>}
                    {activos.map((x) => (
                      <Link
                        key={x.id}
                        href={`/proyectos/${x.id}`}
                        title={x.rolesEquipo?.[p.id]}
                        className="rounded-full border bg-background px-2.5 py-0.5 text-xs hover:border-brand-teal-light hover:bg-accent"
                      >
                        {x.nombre}
                        {x.responsableId === p.id && <span className="ml-1 text-brand-teal-dark">★</span>}
                      </Link>
                    ))}
                    {finalizados > 0 && (
                      <span className="px-1 py-0.5 text-xs text-muted-foreground">
                        +{finalizados} {finalizados === 1 ? "finalizado" : "finalizados"}
                      </span>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant="outline" title="Tareas pendientes y en curso">
                      {abiertas} {abiertas === 1 ? "tarea abierta" : "tareas abiertas"}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={cn(carga.vencidas > 0 && "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300")}
                    >
                      {carga.vencidas} {carga.vencidas === 1 ? "vencida" : "vencidas"}
                    </Badge>
                    {agenda && p.id !== usuario.id && <BotonReservar url={agenda} nombre={p.nombre} compacto />}
                    {admin && (
                      <span className="flex">
                        <BotonEnlaceAcceso personaId={p.id} nombre={p.nombre} />
                        <EditarPersona persona={p} esUnoMismo={p.id === usuario.id} />
                        {p.id !== usuario.id && (
                          <BotonEliminar
                            tipo="persona"
                            id={p.id}
                            nombre={p.nombre}
                            advertencia="Ya no va a poder entrar a la plataforma. Sale de los equipos de proyecto y sus tareas quedan sin responsable."
                          />
                        )}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">★ Responsable del proyecto.</p>
        </CardContent>
      </Card>
    </>
  );
}
