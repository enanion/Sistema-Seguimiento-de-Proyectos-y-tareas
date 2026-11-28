"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { MODO_DEMO } from "@/lib/supabase/config";
import { supabaseAdmin, supabaseUsuario } from "@/lib/supabase/servidor";

type Resultado = { error?: string };

export async function iniciarSesion(_previo: Resultado, fd: FormData): Promise<Resultado> {
  if (MODO_DEMO) redirect("/");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return { error: "Completá tu email y tu contraseña" };
  const ip = await ipDelPedido();
  if (await demasiadosIntentos(email, ip)) {
    return { error: "Hubo demasiados intentos fallidos. Esperá 15 minutos y probá de nuevo." };
  }
  const sb = await supabaseUsuario();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "invalid_credentials") {
      await anotarIntentoFallido(email, ip);
      return { error: "El email o la contraseña no son correctos" };
    }
    if (error.code === "email_not_confirmed") return { error: "Tu email todavía no está confirmado. Pedí un enlace nuevo a quien te invitó." };
    // Otro problema (por ejemplo, una clave de Supabase mal cargada): el detalle queda en los logs de Vercel.
    console.error("Error al iniciar sesión:", error);
    return { error: `No se pudo iniciar sesión (código ${error.code ?? error.status ?? "desconocido"}). Probá de nuevo en un rato.` };
  }
  redirect(rutaInterna(String(fd.get("siguiente") ?? "")));
}

/** Solo rutas internas de la app (evita que un enlace mande a otro sitio después de entrar). */
function rutaInterna(siguiente: string): string {
  if (!siguiente.startsWith("/")) return "/";
  try {
    // El navegador ignora tabulaciones y saltos de línea, así que "/\t/sitio.com" sería "//sitio.com": se interpreta igual que él.
    const base = "https://app.invalid";
    const u = new URL(siguiente, base);
    return u.origin === base ? `${u.pathname}${u.search}${u.hash}` : "/";
  } catch {
    return "/";
  }
}

// ---------- Freno a quien prueba contraseñas ----------
// El login pasa por el servidor, así que Supabase ve todos los intentos desde Vercel y su propio límite
// queda compartido entre todos. Por eso se cuentan acá, por email y por dirección de quien entra.

const VENTANA_MIN = 15;
const MAX_POR_EMAIL = 5;
const MAX_POR_IP = 20;

async function ipDelPedido(): Promise<string> {
  const h = await headers();
  return (h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "desconocida").trim();
}

async function demasiadosIntentos(email: string, ip: string): Promise<boolean> {
  try {
    const admin = supabaseAdmin();
    const desde = new Date(Date.now() - VENTANA_MIN * 60_000).toISOString();
    const [porEmail, porIp] = await Promise.all([
      admin.from("intentos_login").select("id", { count: "exact", head: true }).eq("email", email).gte("creado_en", desde),
      admin.from("intentos_login").select("id", { count: "exact", head: true }).eq("ip", ip).gte("creado_en", desde),
    ]);
    if (porEmail.error || porIp.error) throw porEmail.error ?? porIp.error;
    return (porEmail.count ?? 0) >= MAX_POR_EMAIL || (porIp.count ?? 0) >= MAX_POR_IP;
  } catch (e) {
    // Si falla el control (por ejemplo, falta la migración 0004), no se bloquea el acceso.
    console.error("No se pudo controlar los intentos de inicio de sesión:", e);
    return false;
  }
}

async function anotarIntentoFallido(email: string, ip: string) {
  try {
    const admin = supabaseAdmin();
    await admin.from("intentos_login").insert({ email, ip });
    // Limpieza: los intentos de más de un día ya no sirven.
    await admin.from("intentos_login").delete().lt("creado_en", new Date(Date.now() - 86_400_000).toISOString());
  } catch (e) {
    console.error("No se pudo anotar el intento de inicio de sesión:", e);
  }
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
