import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangleIcon } from "lucide-react";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Encabezado, EstadoIssueBadge, Vacio, VisibilidadBadge } from "@/components/comunes";
import { getClienteSinControl, getIssues, getProyectoSinControl, getUsuarioActual, nombreDe } from "@/lib/datos";
import { fecha } from "@/lib/formato";
import { ESTADO_ISSUE_LABEL, type EstadoIssue } from "@/lib/types";

export const metadata: Metadata = { title: "Issues" };

export default async function IssuesPage() {
  const usuario = await getUsuarioActual();
  const issues = getIssues(usuario);
  const grupos: EstadoIssue[] = ["abierto", "en_analisis", "resuelto"];

  return (
    <>
      <Encabezado
        antetitulo="Reunión semanal"
        titulo="Issues"
        bajada="Problemas que bloquean el avance de los proyectos. Se identifican, se discuten y se resuelven (IDS)."
      />
      {issues.length === 0 && <Vacio>No hay issues.</Vacio>}
      <div className="space-y-8">
        {grupos.map((estado) => {
          const lista = issues.filter((i) => i.estado === estado);
          if (lista.length === 0) return null;
          return (
            <section key={estado}>
              <h2 className="mb-3 text-sm font-semibold tracking-wider text-muted-foreground uppercase">
                {ESTADO_ISSUE_LABEL[estado]} ({lista.length})
              </h2>
              <ul className="grid gap-3 lg:grid-cols-2">
                {lista.map((i) => {
                  const p = getProyectoSinControl(i.proyectoId)!;
                  return (
                    <li key={i.id}>
                      <Link href={`/issues/${i.id}`} className="group block h-full rounded-xl">
                        <Card size="sm" className="h-full transition-shadow group-hover:shadow-md">
                          <CardHeader>
                            <CardDescription className="text-xs font-semibold tracking-wider text-brand-teal-dark uppercase">
                              {getClienteSinControl(p.clienteId)?.nombre} · {p.nombre}
                            </CardDescription>
                            <CardTitle className="flex items-start gap-2 text-base">
                              <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-amber-600" />
                              {i.titulo}
                            </CardTitle>
                            <CardDescription>
                              {nombreDe(i.responsableId)} · {fecha(i.fecha, true)}
                            </CardDescription>
                            <CardAction className="flex gap-2">
                              <VisibilidadBadge visibilidad={i.visibilidad} />
                              <EstadoIssueBadge estado={i.estado} />
                            </CardAction>
                          </CardHeader>
                        </Card>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
