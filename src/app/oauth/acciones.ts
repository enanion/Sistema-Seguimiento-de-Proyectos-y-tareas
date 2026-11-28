"use server";

import { redirect } from "next/navigation";
import { MODO_DEMO } from "@/lib/supabase/config";
import { supabaseUsuario } from "@/lib/supabase/servidor";

/** La persona permite (o no) que Claude u otra aplicación acceda a la plataforma con su usuario. */
export async function decidirAutorizacion(fd: FormData) {
  if (MODO_DEMO) redirect("/");
  const id = String(fd.get("authorization_id") ?? "");
  const permitir = fd.get("decision") === "permitir";
  if (!id) redirect("/");
  const sb = await supabaseUsuario();
  const { data, error } = permitir
    ? await sb.auth.oauth.approveAuthorization(id, { skipBrowserRedirect: true })
    : await sb.auth.oauth.denyAuthorization(id, { skipBrowserRedirect: true });
  if (error || !data?.redirect_url) {
    console.error("OAuth:", error);
    redirect(`/oauth/consentimiento?authorization_id=${encodeURIComponent(id)}&error=1`);
  }
  // Vuelve a Claude con el código de autorización (o con el aviso de que se rechazó).
  redirect(data.redirect_url);
}
