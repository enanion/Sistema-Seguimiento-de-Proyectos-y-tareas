import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PantallaAcceso } from "@/components/pantalla-acceso";
import { FormLogin } from "@/components/formularios-sesion";
import { MODO_DEMO } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Iniciar sesión" };

const ERRORES: Record<string, string> = {
  enlace: "El enlace no es válido o ya venció. Pedí uno nuevo a quien te invitó.",
};

async function Formulario({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { error } = await searchParams;
  return <FormLogin errorInicial={typeof error === "string" ? ERRORES[error] : undefined} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  if (MODO_DEMO) redirect("/");
  return (
    <PantallaAcceso titulo="Iniciar sesión" bajada="Entrá con el email y la contraseña de tu usuario.">
      <Suspense fallback={<FormLogin />}>
        <Formulario searchParams={searchParams} />
      </Suspense>
    </PantallaAcceso>
  );
}
