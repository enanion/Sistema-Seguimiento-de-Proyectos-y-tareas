import type { Metadata } from "next";
import { Encabezado, Vacio } from "@/components/comunes";
import { TarjetaProyecto } from "@/components/tarjeta-proyecto";
import { getProyectosVisibles } from "@/lib/datos";

export const metadata: Metadata = { title: "Proyectos" };

export default async function ProyectosPage() {
  const proyectos = await getProyectosVisibles();
  return (
    <>
      <Encabezado antetitulo="Proyectos" titulo="Proyectos" bajada="Proyectos de consultoría en los que participás." />
      {proyectos.length === 0 ? (
        <Vacio>No hay proyectos para mostrar.</Vacio>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {proyectos.map((p) => (
            <TarjetaProyecto key={p.id} proyecto={p} />
          ))}
        </div>
      )}
    </>
  );
}
