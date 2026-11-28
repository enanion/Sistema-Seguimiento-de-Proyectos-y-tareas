"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { guardarContrasena, iniciarSesion } from "@/app/acciones-sesion";

function Error({ mensaje }: { mensaje?: string }) {
  if (!mensaje) return null;
  return (
    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
      {mensaje}
    </p>
  );
}

export function FormLogin({ errorInicial, siguiente }: { errorInicial?: string; siguiente?: string }) {
  const [estado, accion, pendiente] = useActionState(iniciarSesion, { error: errorInicial });
  return (
    <form action={accion} className="grid gap-4">
      {siguiente && <input type="hidden" name="siguiente" value={siguiente} />}
      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required autoFocus />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <Error mensaje={estado.error} />
      <Button type="submit" disabled={pendiente} className="w-full">
        {pendiente ? "Entrando…" : "Entrar"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        ¿Olvidaste tu contraseña? Pedile un enlace nuevo a quien te invitó.
      </p>
    </form>
  );
}

export function FormNuevaContrasena() {
  const [estado, accion, pendiente] = useActionState(guardarContrasena, {});
  return (
    <form action={accion} className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="password">Contraseña nueva</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required autoFocus />
        <p className="text-xs text-muted-foreground">Al menos 8 caracteres.</p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="repetida">Repetila</Label>
        <Input id="repetida" name="repetida" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <Error mensaje={estado.error} />
      <Button type="submit" disabled={pendiente} className="w-full">
        {pendiente ? "Guardando…" : "Guardar y entrar"}
      </Button>
    </form>
  );
}
