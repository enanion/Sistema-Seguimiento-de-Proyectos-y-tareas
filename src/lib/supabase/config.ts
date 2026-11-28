// Configuración de Supabase. Si faltan las variables de entorno, la app funciona en modo demo
// con los datos de ejemplo (src/lib/datos-ejemplo.ts).

/**
 * Se queda solo con "https://xxxx.supabase.co", aunque la variable se haya cargado con algo de más
 * (por ejemplo "/rest/v1/", como aparece en la pantalla Data API de Supabase).
 */
function soloOrigen(valor: string | undefined): string {
  const limpio = (valor ?? "").trim();
  if (!limpio) return "";
  try {
    return new URL(limpio).origin;
  } catch {
    return limpio.replace(/\/+$/, "");
  }
}

export const SUPABASE_URL = soloOrigen(process.env.NEXT_PUBLIC_SUPABASE_URL);
export const SUPABASE_PUBLISHABLE_KEY = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "").trim();

/**
 * Modo demo: sin las variables de Supabase, o forzado con NEXT_PUBLIC_MODO_DEMO=1
 * (por ejemplo, solo en el entorno Preview de Vercel, para tener una versión de prueba con datos de ejemplo).
 */
export const MODO_DEMO =
  process.env.NEXT_PUBLIC_MODO_DEMO === "1" || !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY;

// En Production nunca se entra en modo demo: sin login, con "ver la app como…" y el servidor MCP sin token,
// la app quedaría abierta. Si faltan las variables (o alguien activó la demo), es mejor que falle.
if (MODO_DEMO && process.env.VERCEL_ENV === "production") {
  throw new Error(
    "Production quedó en modo demo: revisá en Vercel las variables NEXT_PUBLIC_SUPABASE_URL y " +
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, y que NEXT_PUBLIC_MODO_DEMO no esté en Production.",
  );
}
