// Errores que se pueden mostrar tal cual a la persona. Cualquier otro error (de la base, de la red, etc.)
// se registra en los logs del servidor y la persona ve un mensaje genérico, para no exponer detalles internos.

export class ErrorParaUsuario extends Error {}

type ErrorBase = { message: string; code?: string };

/** Registra el error y devuelve uno apto para mostrar. Los avisos propios de la base (código P0001) se muestran. */
export function errorDeGuardado(que: string, e: ErrorBase): ErrorParaUsuario {
  console.error(`No se pudo ${que}:`, e);
  return new ErrorParaUsuario(e.code === "P0001" ? `No se pudo ${que}: ${e.message}` : `No se pudo ${que}. Probá de nuevo.`);
}

/** Mensaje para mostrar a partir de cualquier error. */
export function mensajeDeError(e: unknown): string {
  return e instanceof ErrorParaUsuario ? e.message : "Ocurrió un error inesperado. Probá de nuevo.";
}
