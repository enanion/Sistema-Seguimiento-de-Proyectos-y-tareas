import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";

/**
 * Sesión que no viene de las cookies del navegador: la del servidor MCP (Claude actuando como la persona).
 * - userId: quién es la persona.
 * - sb: cliente de Supabase con el token de esa persona (sin él, en modo demo, se usan los datos de ejemplo).
 */
export type SesionExterna = { userId: string; sb?: SupabaseClient };

const sesionExterna = new AsyncLocalStorage<SesionExterna>();

export const getSesionExterna = () => sesionExterna.getStore();

/** Ejecuta una función como si la persona de la sesión externa estuviera usando la app. */
export function conSesionExterna<R>(sesion: SesionExterna, fn: () => R): R {
  return sesionExterna.run(sesion, fn);
}

/** Cliente que actúa con el token de acceso de una persona (por ejemplo, el que obtuvo Claude): la base aplica sus permisos (RLS). */
export function supabaseConToken(token: string): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/**
 * Devuelve el id de la persona dueña del token, o null si el token no es válido, venció o no fue emitido
 * para una aplicación conectada por OAuth (por ejemplo, el token de la sesión web de la persona no sirve).
 * Si está la variable MCP_CLIENTES_PERMITIDOS (ids de aplicaciones OAuth separados por coma), solo se aceptan esas.
 */
export async function verificarToken(token: string): Promise<string | null> {
  const sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return null;
  // Supabase ya validó el token; acá solo se lee para qué aplicación se emitió.
  const clienteId = clienteOAuthDe(token);
  if (!clienteId) return null;
  const permitidos = (process.env.MCP_CLIENTES_PERMITIDOS ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  if (permitidos.length && !permitidos.includes(clienteId)) return null;
  return data.user.id;
}

/** El "client_id" del token: solo lo tienen los tokens que Supabase emite por OAuth. */
function clienteOAuthDe(token: string): string | null {
  try {
    const datos = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"));
    return typeof datos.client_id === "string" && datos.client_id ? datos.client_id : null;
  } catch {
    return null;
  }
}

/** Cliente con la sesión de quien está usando la app: la base de datos aplica sus permisos (RLS). */
export async function supabaseUsuario(): Promise<SupabaseClient> {
  const externa = sesionExterna.getStore();
  if (externa?.sb) return externa.sb;
  const almacen = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) almacen.set(name, value, options);
        } catch {
          // Desde un Server Component no se pueden escribir cookies; el proxy renueva la sesión.
        }
      },
    },
  });
}

/**
 * Cliente con la clave secreta: saltea los permisos de la base de datos.
 * Solo se usa en el servidor, para crear usuarios y en operaciones que la app ya validó.
 */
export function supabaseAdmin() {
  const clave = process.env.SUPABASE_SECRET_KEY;
  if (!clave) throw new Error("Falta la variable SUPABASE_SECRET_KEY");
  return createClient(SUPABASE_URL, clave, { auth: { persistSession: false, autoRefreshToken: false } });
}
