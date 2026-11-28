// Datos del recurso protegido (RFC 9728): le dicen a Claude que el servidor MCP usa el inicio de sesión de Supabase.
// Responde en /.well-known/oauth-protected-resource y en /.well-known/oauth-protected-resource/api/mcp.

import { CORS, RUTA_MCP, origenDe, servidorAutorizacion } from "@/lib/mcp/oauth";

export async function GET(req: Request) {
  const origen = origenDe(req);
  return Response.json(
    {
      resource: `${origen}${RUTA_MCP}`,
      authorization_servers: [servidorAutorizacion()],
      bearer_methods_supported: ["header"],
      resource_name: "BIORG · Seguimiento de proyectos",
      resource_documentation: origen,
    },
    { headers: { ...CORS, "Cache-Control": "public, max-age=3600" } },
  );
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
