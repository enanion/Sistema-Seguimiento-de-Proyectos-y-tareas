import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { MODO_DEMO, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

// Rutas que se pueden ver sin iniciar sesión.
const PUBLICAS = ["/login", "/auth/"];
// El servidor MCP y sus datos de descubrimiento se autentican con el token de Claude, no con cookies.
const SIN_COOKIES = ["/api/mcp", "/.well-known/"];

/** Renueva la sesión de Supabase en cada pedido y manda al login a quien no la tiene. */
export async function proxy(request: NextRequest) {
  if (MODO_DEMO || SIN_COOKIES.some((p) => request.nextUrl.pathname.startsWith(p))) return NextResponse.next();

  let respuesta = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) request.cookies.set(name, value);
        respuesta = NextResponse.next({ request });
        for (const { name, value, options } of lista) respuesta.cookies.set(name, value, options);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const ruta = request.nextUrl.pathname;
  if (!data?.claims && !PUBLICAS.some((p) => ruta.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    // Después de entrar, vuelve a donde quería ir (por ejemplo, la pantalla para conectar Claude).
    if (ruta !== "/") url.searchParams.set("siguiente", ruta + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return respuesta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brand/|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
