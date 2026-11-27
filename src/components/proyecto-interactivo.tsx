"use client";

// Piezas interactivas de la pantalla de proyecto: tildar tareas y crear objetivos y tareas.

import { useState, useTransition } from "react";
import { PlusIcon, UploadIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cambiarEstadoTarea, nuevaTarea, nuevoObjetivo } from "@/app/acciones";
import type { EstadoTarea } from "@/lib/types";

export type OpcionPersona = { id: string; nombre: string; detalle: string };

export function CheckTarea({
  tareaId,
  estado,
  titulo,
  habilitado,
}: {
  tareaId: string;
  estado: EstadoTarea;
  titulo: string;
  habilitado: boolean;
}) {
  const [pendiente, start] = useTransition();
  return (
    <Checkbox
      checked={estado === "hecha"}
      disabled={!habilitado || pendiente}
      aria-label={`Marcar "${titulo}" como hecha`}
      className="mt-0.5 data-[state=checked]:border-brand-teal data-[state=checked]:bg-brand-teal"
      onCheckedChange={(v) =>
        start(async () => {
          const r = await cambiarEstadoTarea(tareaId, v ? "hecha" : "pendiente");
          if (r.error) toast.error(r.error);
        })
      }
    />
  );
}

function SelectorPersona({ personas, name }: { personas: OpcionPersona[]; name: string }) {
  return (
    <Select name={name} required>
      <SelectTrigger id={name} className="w-full min-w-0 [&>span]:truncate">
        <SelectValue placeholder="Elegí una persona" />
      </SelectTrigger>
      <SelectContent>
        {personas.map((p) => (
          <SelectItem key={p.id} value={p.id}>
            {p.nombre} <span className="text-muted-foreground">· {p.detalle}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function useFormulario(accion: (fd: FormData) => Promise<{ ok?: boolean; error?: string }>, exito: string) {
  const [abierto, setAbierto] = useState(false);
  const [pendiente, start] = useTransition();
  const enviar = (fd: FormData) =>
    start(async () => {
      const r = await accion(fd);
      if (r.error) return void toast.error(r.error);
      toast.success(exito);
      setAbierto(false);
    });
  return { abierto, setAbierto, pendiente, enviar };
}

export function DialogoNuevaTarea({
  objetivoId,
  objetivoTitulo,
  personas,
}: {
  objetivoId: string;
  objetivoTitulo: string;
  personas: OpcionPersona[];
}) {
  const f = useFormulario(nuevaTarea, "Tarea agregada");
  return (
    <Dialog open={f.abierto} onOpenChange={f.setAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-brand-teal-dark">
          <PlusIcon /> Agregar tarea
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form action={f.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Nueva tarea</DialogTitle>
            <DialogDescription>Objetivo: {objetivoTitulo}</DialogDescription>
          </DialogHeader>
          <input type="hidden" name="objetivoId" value={objetivoId} />
          <div className="grid gap-2">
            <Label htmlFor="titulo">¿Qué hay que hacer?</Label>
            <Input id="titulo" name="titulo" required autoFocus placeholder="Ej.: Relevar el proceso de compras" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="responsableId">Responsable</Label>
              <SelectorPersona personas={personas} name="responsableId" />
            </div>
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="fechaLimite">Fecha límite</Label>
              <Input id="fechaLimite" name="fechaLimite" type="date" required />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={f.pendiente}>
              Guardar tarea
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DialogoNuevoObjetivo({ proyectoId, personas }: { proyectoId: string; personas: OpcionPersona[] }) {
  const f = useFormulario(nuevoObjetivo, "Objetivo agregado");
  return (
    <Dialog open={f.abierto} onOpenChange={f.setAbierto}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon /> Nuevo objetivo
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form action={f.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Nuevo objetivo</DialogTitle>
            <DialogDescription>Después vas a poder agregarle tareas y entregables.</DialogDescription>
          </DialogHeader>
          <input type="hidden" name="proyectoId" value={proyectoId} />
          <div className="grid gap-2">
            <Label htmlFor="titulo">Objetivo</Label>
            <Input id="titulo" name="titulo" required autoFocus placeholder="Ej.: Documentar los procesos de planta" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="descripcion">Descripción (opcional)</Label>
            <Textarea id="descripcion" name="descripcion" rows={3} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="responsableId">Responsable</Label>
              <SelectorPersona personas={personas} name="responsableId" />
            </div>
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="fechaLimite">Fecha límite</Label>
              <Input id="fechaLimite" name="fechaLimite" type="date" required />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={f.pendiente}>
              Guardar objetivo
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function BotonSubirArchivo({ texto = "Subir archivo" }: { texto?: string }) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => toast.info("La carga de archivos se activa cuando conectemos Supabase.")}
    >
      <UploadIcon /> {texto}
    </Button>
  );
}
