import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { PantallaAcceso } from "@/components/pantalla-acceso";
import { cerrarSesion } from "@/app/acciones-sesion";

export const metadata: Metadata = { title: "Sin acceso" };

export default function SinAccesoPage() {
  return (
    <PantallaAcceso
      titulo="Tu usuario todavía no está habilitado"
      bajada="Iniciaste sesión, pero tu usuario no está cargado en la plataforma. Pedile al administrador que te agregue."
    >
      <form action={cerrarSesion}>
        <Button type="submit" variant="outline" className="w-full">
          Cerrar sesión
        </Button>
      </form>
    </PantallaAcceso>
  );
}
