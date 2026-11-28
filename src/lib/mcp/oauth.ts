import "server-only";

// Datos de descubrimiento OAuth para que Claude sepa dónde iniciar sesión.
// Quien emite los tokens es Supabase Auth (su "OAuth Server"); esta app solo pone la pantalla de permiso
// (src/app/oauth/consentimiento) y el servidor MCP valida los tokens.

import { SUPABASE_URL } from "@/lib/supabase/config";

export const RUTA_MCP = "/api/mcp";

/** Dirección pública de la app, tal como la ve quien hace el pedido (respeta el dominio de Vercel). */
export function origenDe(req: Request): string {
  const url = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? url.host;
  const proto = req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  return `${proto.split(",")[0]}://${host.split(",")[0]}`;
}

/** Servidor de autorización: Supabase Auth del proyecto. */
export const servidorAutorizacion = () => `${SUPABASE_URL}/auth/v1`;

/** Dónde publica sus datos el servidor de autorización (RFC 8414). */
export const metadatosAutorizacionUrl = () => `${SUPABASE_URL}/.well-known/oauth-authorization-server/auth/v1`;

/** Dirección de los datos del recurso protegido (RFC 9728), que se informa en las respuestas 401. */
export const metadatosRecursoUrl = (origen: string) => `${origen}/.well-known/oauth-protected-resource${RUTA_MCP}`;

export const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
};
