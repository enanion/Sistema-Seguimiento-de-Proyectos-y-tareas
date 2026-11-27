"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useTransition } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function FiltrosCalendario({ proyectos }: { proyectos: { id: string; nombre: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pendiente, start] = useTransition();
  const u = useId();

  const cambiar = (clave: string, valor: string | null) => {
    const nuevo = new URLSearchParams(params);
    if (valor) nuevo.set(clave, valor);
    else nuevo.delete(clave);
    start(() => router.push(`${pathname}?${nuevo.toString()}`));
  };

  return (
    <div className="flex flex-wrap items-center gap-4" aria-busy={pendiente}>
      <div className="flex items-center gap-2">
        <Label htmlFor={u + "proyecto"} className="text-sm text-muted-foreground">
          Proyecto
        </Label>
        <Select value={params.get("proyecto") ?? "todos"} onValueChange={(v) => cambiar("proyecto", v === "todos" ? null : v)}>
          <SelectTrigger id={u + "proyecto"} className="w-64 bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos los proyectos</SelectItem>
            {proyectos.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={params.get("mios") === "1"} onCheckedChange={(v) => cambiar("mios", v ? "1" : null)} />
        Solo lo mío
      </label>
    </div>
  );
}
