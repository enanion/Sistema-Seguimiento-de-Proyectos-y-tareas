import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AvatarPersona, Encabezado } from "@/components/comunes";
import { DialogoNuevaPersona } from "@/components/formularios-admin";
import { BotonEnlaceAcceso } from "@/components/enlace-acceso";
import { BotonEliminar, EditarPersona } from "@/components/edicion";
import { getPersonas, getProyectosDePersona, getUsuarioActual } from "@/lib/datos";
import { ROL_LABEL, esBiorg } from "@/lib/types";

export const metadata: Metadata = { title: "Equipo BIORG" };

export default async function EquipoPage() {
  const usuario = await getUsuarioActual();
  if (usuario.rol !== "admin") notFound();
  const equipo = getPersonas().filter(esBiorg);

  return (
    <>
      <Encabezado antetitulo="Administración" titulo="Equipo BIORG" bajada="Consultores y administradores de la consultora." />
      <Card>
        <CardHeader>
          <CardTitle>Personas ({equipo.length})</CardTitle>
          <CardDescription>Para sumar a alguien a un proyecto, editá el equipo desde la página del proyecto.</CardDescription>
          <CardAction>
            <DialogoNuevaPersona roles={["admin", "consultor"]} titulo="Agregar persona al equipo BIORG" />
          </CardAction>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {equipo.map((p) => {
              const proyectos = getProyectosDePersona(p.id).map((x) => x.nombre);
              return (
                <li key={p.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <AvatarPersona nombre={p.nombre} emoji={p.emoji} color={p.color} className="size-9" />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{p.nombre}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[p.puesto, ROL_LABEL[p.rol], p.email].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground sm:max-w-[45%] sm:text-right">
                    {proyectos.length ? proyectos.join(" · ") : "Sin proyectos asignados"}
                  </p>
                  <div className="flex shrink-0">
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
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </>
  );
}
