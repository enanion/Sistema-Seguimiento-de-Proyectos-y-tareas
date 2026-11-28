"use server";

import { redirect } from "next/navigation";
import { MODO_DEMO } from "@/lib/supabase/config";
import { supabaseUsuario } from "@/lib/supabase/servidor";

type Resultado = { error?: string };

export async function iniciarSesion(_previo: Resultado, fd: FormData): Promise<Resultado> {
  if (MODO_DEMO) redirect("/");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return { error: "Completá tu email y tu contraseña" };
  const sb = await supabaseUsuario();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "invalid_credentials") return { error: "El email o la contraseña no son correctos" };
    if (error.code === "email_not_confirmed") return { error: "Tu email todavía no está confirmado. Pedí un enlace nuevo a quien te invitó." };
    // Otro problema (por ejemplo, una clave de Supabase mal cargada): se muestra la causa para poder resolverlo.
    console.error("Error al iniciar sesión:", error);
    return { error: `No se pudo iniciar sesión (${error.code ?? error.status ?? "error"}): ${error.message}` };
  }
  // Solo rutas internas de la app (evita que un enlace mande a otro sitio).
  const siguiente = String(fd.get("siguiente") ?? "");
  redirect(siguiente.startsWith("/") && !siguiente.startsWith("//") && !siguiente.startsWith("/\\") ? siguiente : "/");
}

export async function cerrarSesion() {
  if (!MODO_DEMO) await (await supabaseUsuario()).auth.signOut();
  redirect(MODO_DEMO ? "/" : "/login");
}

export async function guardarContrasena(_previo: Resultado, fd: FormData): Promise<Resultado> {
  if (MODO_DEMO) redirect("/");
  const password = String(fd.get("password") ?? "");
  const repetida = String(fd.get("repetida") ?? "");
  if (password.length < 8) return { error: "La contraseña tiene que tener al menos 8 caracteres" };
  if (password !== repetida) return { error: "Las contraseñas no coinciden" };
  const sb = await supabaseUsuario();
  const { data } = await sb.auth.getUser();
  if (!data.user) return { error: "El enlace venció. Pedí uno nuevo a quien te invitó." };
  const { error } = await sb.auth.updateUser({ password });
  if (error) return { error: error.message.includes("different") ? "Elegí una contraseña distinta a la anterior" : "No se pudo guardar la contraseña" };
  redirect("/");
}

/**
 * Verifica un enlace de acceso (invitación o contraseña olvidada) y abre la sesión.
 * Se hace al tocar "Continuar" y no al abrir el enlace, porque WhatsApp y otras apps abren los
 * enlaces solas para armar la vista previa, y eso gastaría el enlace (es de un solo uso).
 */
export async function confirmarEnlace(fd: FormData) {
  if (MODO_DEMO) redirect("/");
  const tokenHash = String(fd.get("token_hash") ?? "");
  const tipo = String(fd.get("type") ?? "");
  if (!tokenHash || (tipo !== "invite" && tipo !== "recovery")) redirect("/login?error=enlace");
  const sb = await supabaseUsuario();
  const { error } = await sb.auth.verifyOtp({ type: tipo, token_hash: tokenHash });
  if (error) redirect("/login?error=enlace");
  redirect("/nueva-contrasena");
}
