import Link from "next/link";
import { AlertTriangleIcon, CheckCircle2Icon, CircleDashedIcon, ClockIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BarraProgreso, Encabezado, EstadoProyectoBadge, EstadoTareaBadge, Vacio } from "@/components/comunes";
import {
  getClienteSinControl,
  getMisTareas,
  getProyectosVisibles,
  getTareasDeProyecto,
  getUsuarioActual,
} from "@/lib/datos";
import { contarPorEstado, estaVencida, fecha, progreso } from "@/lib/formato";

export default async function InicioPage() {
  const [usuario, misTareas, proyectos] = await Promise.all([
    getUsuarioActual(),
    getMisTareas(),
    getProyectosVisibles(),
  ]);

  const abiertas = misTareas.filter((t) => t.estado !== "hecha").sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite));
  const conteo = contarPorEstado(misTareas);
  const vencidas = misTareas.filter(estaVencida).length;

  const tarjetas = [
    { titulo: "Pendientes", valor: conteo.pendiente, icono: CircleDashedIcon, color: "text-muted-foreground" },
    { titulo: "En curso", valor: conteo.en_curso, icono: ClockIcon, color: "text-amber-600" },
    { titulo: "Vencidas", valor: vencidas, icono: AlertTriangleIcon, color: "text-red-600" },
    { titulo: "Hechas", valor: conteo.hecha, icono: CheckCircle2Icon, color: "text-brand-teal" },
  ];

  return (
    <>
      <Encabezado antetitulo="Inicio" titulo={`Hola, ${usuario.nombre.split(" ")[0]}`} bajada="Este es el resumen de tu trabajo." />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tarjetas.map((t) => (
          <Card key={t.titulo} size="sm">
            <CardHeader>
              <CardDescription className="flex items-center gap-2">
                <t.icono className={`size-4 ${t.color}`} />
                {t.titulo}
              </CardDescription>
              <p className="text-3xl font-bold text-brand-navy tabular-nums dark:text-foreground">{t.valor}</p>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Mis próximas tareas</CardTitle>
            <CardDescription>Ordenadas por fecha límite</CardDescription>
          </CardHeader>
          <CardContent>
            {abiertas.length === 0 ? (
              <Vacio>No tenés tareas abiertas.</Vacio>
            ) : (
              <ul className="divide-y">
                {abiertas.slice(0, 6).map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{t.titulo}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        <Link href={`/proyectos/${t.proyectoId}`} className="hover:underline">
                          {t.cliente} · {t.proyecto}
                        </Link>
                      </p>
                    </div>
                    <span className="hidden text-sm text-muted-foreground tabular-nums sm:block">{fecha(t.fechaLimite, true)}</span>
                    <EstadoTareaBadge estado={t.estado} fechaLimite={t.fechaLimite} />
                  </li>
                ))}
              </ul>
            )}
            {abiertas.length > 0 && (
              <Button asChild variant="outline" size="sm" className="mt-4">
                <Link href="/mis-tareas">Ver todas mis tareas</Link>
              </Button>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Avance de proyectos</CardTitle>
            <CardDescription>Porcentaje de tareas hechas</CardDescription>
          </CardHeader>
          <CardContent>
            {proyectos.length === 0 ? (
              <Vacio>Todavía no participás en ningún proyecto.</Vacio>
            ) : (
              <ul className="space-y-5">
                {proyectos.map((p) => (
                  <li key={p.id}>
                    <div className="mb-1.5 flex items-start justify-between gap-2">
                      <Link href={`/proyectos/${p.id}`} className="min-w-0 hover:underline">
                        <p className="truncate text-sm font-medium">{p.nombre}</p>
                        <p className="truncate text-xs text-muted-foreground">{getClienteSinControl(p.clienteId)?.nombre}</p>
                      </Link>
                      <EstadoProyectoBadge estado={p.estado} />
                    </div>
                    <BarraProgreso valor={progreso(getTareasDeProyecto(p.id))} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
