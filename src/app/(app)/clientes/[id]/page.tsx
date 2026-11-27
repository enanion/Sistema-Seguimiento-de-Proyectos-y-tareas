import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AvatarPersona, Encabezado, Vacio } from "@/components/comunes";
import { TarjetaProyecto } from "@/components/tarjeta-proyecto";
import { getCliente, getPersonas, getProyectosVisibles } from "@/lib/datos";
import { ROL_LABEL, esBiorg } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/clientes/[id]">) {
  const c = await getCliente((await params).id);
  return { title: c?.nombre ?? "Cliente" };
}

export default async function ClientePage({ params }: PageProps<"/clientes/[id]">) {
  const { id } = await params;
  const cliente = await getCliente(id);
  if (!cliente) notFound();

  const proyectos = await getProyectosVisibles(cliente.id);
  const personas = getPersonas().filter((p) => p.clienteId === cliente.id);
  const idsBiorg = new Set(proyectos.flatMap((p) => p.participanteIds));
  const consultores = getPersonas().filter((p) => esBiorg(p) && idsBiorg.has(p.id));

  return (
    <>
      <Encabezado antetitulo={cliente.rubro} titulo={cliente.nombre} />
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="mb-3 text-lg font-semibold">Proyectos</h2>
          {proyectos.length === 0 ? (
            <Vacio>No hay proyectos visibles para vos en este cliente.</Vacio>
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
              <CardDescription>Equipo del cliente</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {personas.map((p) => (
                  <li key={p.id} className="flex items-center gap-3">
                    <AvatarPersona nombre={p.nombre} className="size-8" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.nombre}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {p.puesto} · {ROL_LABEL[p.rol]}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Consultores BIORG</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {consultores.map((p) => (
                  <li key={p.id} className="flex items-center gap-3">
                    <AvatarPersona nombre={p.nombre} className="size-8" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.nombre}</p>
                      <p className="truncate text-xs text-muted-foreground">{p.puesto}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </aside>
      </div>
    </>
  );
}
