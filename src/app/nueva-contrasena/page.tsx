import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PantallaAcceso } from "@/components/pantalla-acceso";
import { FormNuevaContrasena } from "@/components/formularios-sesion";
import { MODO_DEMO } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Elegí tu contraseña" };

export default function NuevaContrasenaPage() {
  if (MODO_DEMO) redirect("/");
  return (
    <PantallaAcceso titulo="Elegí tu contraseña" bajada="La vas a usar para entrar a la plataforma con tu email.">
      <FormNuevaContrasena />
    </PantallaAcceso>
  );
}
