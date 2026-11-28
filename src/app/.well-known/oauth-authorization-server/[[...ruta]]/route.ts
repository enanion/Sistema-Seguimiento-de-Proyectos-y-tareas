// Copia de los datos del servidor de autorización (Supabase Auth), para clientes MCP que los buscan
// en el mismo dominio del servidor MCP en lugar de seguir los datos del recurso protegido.

import { CORS, metadatosAutorizacionUrl } from "@/lib/mcp/oauth";
import { MODO_DEMO } from "@/lib/supabase/config";

export async function GET() {
  if (MODO_DEMO) return Response.json({ error: "No disponible en modo demo" }, { status: 404, headers: CORS });
  const r = await fetch(metadatosAutorizacionUrl(), { cache: "no-store" });
  if (!r.ok) return Response.json({ error: "No se pudieron leer los datos de Supabase" }, { status: 502, headers: CORS });
  return Response.json(await r.json(), { headers: { ...CORS, "Cache-Control": "public, max-age=3600" } });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
