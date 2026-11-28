import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { PantallaAcceso } from "@/components/pantalla-acceso";
import { decidirAutorizacion } from "@/app/oauth/acciones";
import { getUsuarioActual } from "@/lib/datos";
import { MODO_DEMO } from "@/lib/supabase/config";
import { supabaseUsuario } from "@/lib/supabase/servidor";
import { ROL_LABEL } from "@/lib/types";

// Pantalla de permiso: Supabase manda acá a la persona cuando Claude (u otra aplicación) pide conectarse
// con su usuario. Se configura en Supabase como "Authorization Path" del OAuth Server.

export const metadata: Metadata = { title: "Conectar aplicación" };

type Props = PageProps<"/oauth/consentimiento">;

const DOMINIOS_CLAUDE = ["claude.ai", "claude.com", "anthropic.com"];

function dominioDe(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

function Aviso({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <PantallaAcceso titulo={titulo}>
      <p className="text-sm text-muted-foreground">{texto}</p>
    </PantallaAcceso>
  );
}

async function Contenido({ searchParams }: { searchParams: Props["searchParams"] }) {
  const sp = await searchParams;
  const id = typeof sp.authorization_id === "string" ? sp.authorization_id : "";
  if (MODO_DEMO) return <Aviso titulo="Modo demo" texto="La conexión con Claude solo funciona en la versión real de la plataforma." />;
  if (!id) return <Aviso titulo="Falta información" texto="Este enlace no es válido. Volvé a conectar la aplicación desde Claude." />;

  // Si no hay sesión, el proxy ya mandó a iniciar sesión y vuelve acá después.
  const u = await getUsuarioActual();
  const sb = await supabaseUsuario();
  const { data, error } = await sb.auth.oauth.getAuthorizationDetails(id);
  if (error || !data) {
    return <Aviso titulo="No se pudo conectar" texto="El pedido venció o ya se usó. Volvé a conectar la aplicación desde Claude." />;
  }
  // Ya había dado permiso antes: vuelve directo a la aplicación.
  if (!("authorization_id" in data)) redirect(data.redirect_url);

  const app = data.client.name || "Una aplicación";
  // El nombre lo elige quien registró la aplicación, así que se muestra también a qué dominio vuelve el permiso.
  const dominio = dominioDe(data.redirect_uri);
  const esClaude = DOMINIOS_CLAUDE.some((d) => dominio === d || dominio.endsWith(`.${d}`));
  return (
    <PantallaAcceso titulo={`Conectar ${app}`} bajada="Revisá el pedido antes de permitirlo.">
      <div className="grid gap-4 text-sm">
        <p>
          <strong>{app}</strong> quiere entrar a la plataforma de BIORG <strong>con tu usuario</strong>:{" "}
          {u.nombre} ({ROL_LABEL[u.rol]}).
        </p>
        <p className="rounded-lg border px-3 py-2">
          El permiso se entrega a: <strong className="break-all">{dominio || "dirección desconocida"}</strong>
        </p>
        {!esClaude && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
            <strong>Cuidado:</strong> este pedido no vuelve a Claude (claude.ai). Si no lo pediste vos o no conocés ese
            sitio, tocá Cancelar: quien lo reciba podría entrar a la plataforma con tu usuario.
          </p>
        )}
        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          <li>Va a poder ver lo mismo que ves vos: tus proyectos, tareas, reuniones, issues y documentos.</li>
          <li>Va a poder cargar y editar tareas, objetivos, reuniones, issues y enlaces, con tus mismos permisos.</li>
          <li>No va a poder eliminar nada.</li>
        </ul>
        {sp.error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
            No se pudo completar. Probá de nuevo.
          </p>
        )}
        <form action={decidirAutorizacion} className="grid gap-2">
          <input type="hidden" name="authorization_id" value={id} />
          <Button type="submit" name="decision" value="permitir" className="w-full">
            Permitir
          </Button>
          <Button type="submit" name="decision" value="rechazar" variant="outline" className="w-full">
            Cancelar
          </Button>
        </form>
        <p className="text-xs text-muted-foreground">Podés desconectarla cuando quieras desde Claude.</p>
      </div>
    </PantallaAcceso>
  );
}

export default function ConsentimientoPage({ searchParams }: Props) {
  return (
    <Suspense fallback={null}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
