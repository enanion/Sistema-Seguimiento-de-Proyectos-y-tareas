import type { Metadata } from "next";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { PantallaAcceso } from "@/components/pantalla-acceso";
import { confirmarEnlace } from "@/app/acciones-sesion";

export const metadata: Metadata = { title: "Acceso" };

type Props = PageProps<"/auth/confirm">;

async function Contenido({ searchParams }: { searchParams: Props["searchParams"] }) {
  const sp = await searchParams;
  const tokenHash = typeof sp.token_hash === "string" ? sp.token_hash : "";
  const tipo = typeof sp.type === "string" ? sp.type : "";
  const invitacion = tipo === "invite";

  return (
    <PantallaAcceso
      titulo={invitacion ? "¡Te damos la bienvenida!" : "Entrar a la plataforma"}
      bajada={
        invitacion
          ? "Te invitaron a la plataforma de seguimiento de proyectos de BIORG. Tocá Continuar para elegir tu contraseña."
          : "Tocá Continuar para elegir una contraseña nueva."
      }
    >
      <form action={confirmarEnlace}>
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={tipo} />
        <Button type="submit" className="w-full">
          Continuar
        </Button>
      </form>
    </PantallaAcceso>
  );
}

export default function ConfirmarPage({ searchParams }: Props) {
  return (
    <Suspense fallback={null}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
