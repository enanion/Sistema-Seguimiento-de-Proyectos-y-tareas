import Link from "next/link";
import { CalendarIcon, TargetIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, CardAction } from "@/components/ui/card";
import { BarraProgreso, EstadoProyectoBadge } from "@/components/comunes";
import { getClienteSinControl, getObjetivos, getTareasDeProyecto } from "@/lib/datos";
import { fecha, progreso } from "@/lib/formato";
import type { Proyecto } from "@/lib/types";

export async function TarjetaProyecto({ proyecto, mostrarCliente = true }: { proyecto: Proyecto; mostrarCliente?: boolean }) {
  const tareas = await getTareasDeProyecto(proyecto.id);
  return (
    <Link href={`/proyectos/${proyecto.id}`} className="group block rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
      <Card className="h-full transition-shadow group-hover:shadow-md group-hover:ring-brand-teal-light">
        <CardHeader>
          {mostrarCliente && (
            <p className="text-xs font-semibold tracking-wider text-brand-teal-dark uppercase">
              {getClienteSinControl(proyecto.clienteId)?.nombre}
            </p>
          )}
          <CardTitle className="text-base">{proyecto.nombre}</CardTitle>
          <CardAction>
            <EstadoProyectoBadge estado={proyecto.estado} />
          </CardAction>
          <CardDescription className="line-clamp-2">{proyecto.descripcion}</CardDescription>
        </CardHeader>
        <CardContent className="mt-auto">
          <BarraProgreso valor={progreso(tareas)} />
        </CardContent>
        <CardFooter className="justify-between border-t py-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <TargetIcon className="size-3.5" /> {getObjetivos(proyecto.id).length} objetivos · {tareas.length} tareas
          </span>
          <span className="flex items-center gap-1">
            <CalendarIcon className="size-3.5" /> {fecha(proyecto.fechaFin, true)}
          </span>
        </CardFooter>
      </Card>
    </Link>
  );
}
