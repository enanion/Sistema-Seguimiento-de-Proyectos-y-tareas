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

export const MODO_DEMO = !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY;
