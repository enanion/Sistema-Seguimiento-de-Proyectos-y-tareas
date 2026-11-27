import type { Metadata } from "next";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Encabezado } from "@/components/comunes";
import { TablaTareas } from "@/components/tabla-tareas";
import { getMisTareas, getTareasVisibles, getUsuarioActual } from "@/lib/datos";

export const metadata: Metadata = { title: "Mis tareas" };

export default async function MisTareasPage() {
  const [usuario, mias, todas] = await Promise.all([getUsuarioActual(), getMisTareas(), getTareasVisibles()]);
  const puedeEditarTodo = usuario.rol !== "integrante";

  return (
    <>
      <Encabezado antetitulo="Tareas" titulo="Mis tareas" bajada="Todo lo que tenés asignado, en un solo lugar." />
      <Tabs defaultValue="mias">
        <TabsList>
          <TabsTrigger value="mias">Asignadas a mí ({mias.length})</TabsTrigger>
          <TabsTrigger value="todas">Todas las que puedo ver ({todas.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="mias" className="mt-4">
          <TablaTareas tareas={mias} usuarioId={usuario.id} puedeEditarTodo={puedeEditarTodo} nombreArchivo="mis-tareas" />
        </TabsContent>
        <TabsContent value="todas" className="mt-4">
          <TablaTareas tareas={todas} usuarioId={usuario.id} puedeEditarTodo={puedeEditarTodo} nombreArchivo="tareas" />
        </TabsContent>
      </Tabs>
    </>
  );
}
