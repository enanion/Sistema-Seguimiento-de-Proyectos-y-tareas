// Configuración de Supabase. Si faltan las variables de entorno, la app funciona en modo demo
// con los datos de ejemplo (src/lib/datos-ejemplo.ts).

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const MODO_DEMO = !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY;
