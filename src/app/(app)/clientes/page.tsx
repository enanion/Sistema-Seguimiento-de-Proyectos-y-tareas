import type { Metadata } from "next";
import Link from "next/link";
import { Building2Icon, FolderKanbanIcon, UsersIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarraProgreso, Encabezado, Vacio } from "@/components/comunes";
import { DialogoNuevoCliente } from "@/components/formularios-admin";
import { getClientesVisibles, getPersonas, getProyectosVisibles, getTareasDeProyecto, getUsuarioActual } from "@/lib/datos";
import { progreso } from "@/lib/formato";

export const metadata: Metadata = { title: "Clientes" };

export default async function ClientesPage() {
  const [usuario, clientes, proyectos] = await Promise.all([getUsuarioActual(), getClientesVisibles(), getProyectosVisibles()]);
  const personas = getPersonas();
  const tareasPorProyecto = new Map(await Promise.all(proyectos.map(async (p) => [p.id, await getTareasDeProyecto(p.id)] as const)));

  return (
    <>
      <Encabezado
        antetitulo="Clientes"
        titulo="Clientes"
        bajada="Organizaciones que acompañamos."
        acciones={usuario.rol === "admin" ? <DialogoNuevoCliente /> : undefined}
      />
      {clientes.length === 0 ? (
        <Vacio>No tenés clientes asignados.</Vacio>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {clientes.map((c) => {
            const suyos = proyectos.filter((p) => p.clienteId === c.id);
            const tareas = suyos.flatMap((p) => tareasPorProyecto.get(p.id) ?? []);
            return (
              <Link key={c.id} href={`/clientes/${c.id}`} className="group block rounded-xl">
                <Card className="h-full transition-shadow group-hover:shadow-md group-hover:ring-brand-teal-light">
                  <CardHeader>
                    <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-accent">
                      <Building2Icon className="size-5 text-brand-teal-dark" />
                    </div>
                    <CardTitle className="text-base">{c.nombre}</CardTitle>
                    <CardDescription>{c.rubro}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <FolderKanbanIcon className="size-3.5" /> {suyos.length} proyectos
                      </span>
                      <span className="flex items-center gap-1">
                        <UsersIcon className="size-3.5" /> {personas.filter((p) => p.clienteId === c.id).length} personas
                      </span>
                    </div>
                    <BarraProgreso valor={progreso(tareas)} />
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
