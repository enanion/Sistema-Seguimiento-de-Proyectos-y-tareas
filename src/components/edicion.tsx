"use client";

// Editar y eliminar: un formulario de edición por tipo de elemento (se abre con los datos actuales)
// y un botón de eliminar con confirmación.

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PencilIcon, Trash2Icon } from "lucide-react";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  editarCliente,
  editarEnlace,
  editarEvento,
  editarIssue,
  editarObjetivo,
  editarPersona,
  editarTarea,
  eliminar,
} from "@/app/acciones";
import { enlaceValido, tipoDeEnlace } from "@/lib/formato";
import {
  CATEGORIA_ARCHIVO_LABEL,
  ROL_LABEL,
  TIPO_ENLACE_LABEL,
  TIPO_EVENTO_LABEL,
  type Archivo,
  type CategoriaArchivo,
  type Evento,
  type Issue,
  type Objetivo,
  type Persona,
  type Rol,
  type Tarea,
  type Visibilidad,
} from "@/lib/types";
import type { TipoEliminable } from "@/lib/escritura";
import type { OpcionPersona } from "@/components/formularios";

type Accion = (fd: FormData) => Promise<{ ok?: true; error?: string }>;

function useEdicion(accion: Accion, exito = "Cambios guardados") {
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

/** Botón de lápiz. Pasa al botón real las propiedades que le agrega DialogTrigger (clic, ref, estado). */
function BotonLapiz({ etiqueta, ...props }: { etiqueta: string } & React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={etiqueta}
      title={etiqueta}
      className="text-muted-foreground hover:text-foreground"
      {...props}
    >
      <PencilIcon />
    </Button>
  );
}

function Campo({ id, label, ayuda, children }: { id: string; label: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {ayuda && <p className="text-xs text-muted-foreground">{ayuda}</p>}
    </div>
  );
}

function SelectorPersona({ id, personas, defecto }: { id: string; personas: OpcionPersona[]; defecto?: string }) {
  return (
    <Select name="responsableId" required defaultValue={defecto}>
      <SelectTrigger id={id} className="w-full min-w-0 [&>span]:truncate">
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

function CampoVisibilidad({ mostrar, defecto }: { mostrar: boolean; defecto: Visibilidad }) {
  const u = useId();
  if (!mostrar) return <input type="hidden" name="visibilidad" value={defecto} />;
  return (
    <Campo id={u} label="¿Quién lo ve?">
      <Select name="visibilidad" defaultValue={defecto}>
        <SelectTrigger id={u} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="compartido">Compartido con el cliente</SelectItem>
          <SelectItem value="interno">Interno (solo BIORG)</SelectItem>
        </SelectContent>
      </Select>
    </Campo>
  );
}

function Pie({ pendiente }: { pendiente: boolean }) {
  return (
    <DialogFooter>
      <Button type="submit" disabled={pendiente}>
        Guardar cambios
      </Button>
    </DialogFooter>
  );
}

// ---------- Tarea ----------

export function EditarTarea({ tarea, personas, mostrarVisibilidad }: { tarea: Tarea; personas: OpcionPersona[]; mostrarVisibilidad: boolean }) {
  const u = useId();
  const e = useEdicion(editarTarea);
  return (
    <Dialog open={e.abierto} onOpenChange={e.setAbierto}>
      <DialogTrigger asChild>
        <BotonLapiz etiqueta={`Editar tarea "${tarea.titulo}"`} />
      </DialogTrigger>
      <DialogContent>
        <form action={e.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Editar tarea</DialogTitle>
            <DialogDescription>El estado se cambia tildando la tarea o desde la tabla de tareas.</DialogDescription>
          </DialogHeader>
          <input type="hidden" name="id" value={tarea.id} />
          <Campo id={u + "titulo"} label="¿Qué hay que hacer?">
            <Input id={u + "titulo"} name="titulo" required defaultValue={tarea.titulo} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id={u + "resp"} label="Responsable">
              <SelectorPersona id={u + "resp"} personas={personas} defecto={tarea.responsableId} />
            </Campo>
            <Campo id={u + "fecha"} label="Fecha límite">
              <Input id={u + "fecha"} name="fechaLimite" type="date" required defaultValue={tarea.fechaLimite} />
            </Campo>
          </div>
          <CampoVisibilidad mostrar={mostrarVisibilidad} defecto={tarea.visibilidad} />
          <Pie pendiente={e.pendiente} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Objetivo ----------

export function EditarObjetivo({ objetivo, personas }: { objetivo: Objetivo; personas: OpcionPersona[] }) {
  const u = useId();
  const e = useEdicion(editarObjetivo);
  return (
    <Dialog open={e.abierto} onOpenChange={e.setAbierto}>
      <DialogTrigger asChild>
        <BotonLapiz etiqueta={`Editar objetivo "${objetivo.titulo}"`} />
      </DialogTrigger>
      <DialogContent>
        <form action={e.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Editar objetivo</DialogTitle>
          </DialogHeader>
          <input type="hidden" name="id" value={objetivo.id} />
          <Campo id={u + "titulo"} label="Objetivo">
            <Input id={u + "titulo"} name="titulo" required defaultValue={objetivo.titulo} />
          </Campo>
          <Campo id={u + "desc"} label="Descripción (opcional)">
            <Textarea id={u + "desc"} name="descripcion" rows={3} defaultValue={objetivo.descripcion} />
          </Campo>
          <Campo id={u + "resp"} label="Responsable">
            <SelectorPersona id={u + "resp"} personas={personas} defecto={objetivo.responsableId} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id={u + "ini"} label="Inicio">
              <Input id={u + "ini"} name="fechaInicio" type="date" required defaultValue={objetivo.fechaInicio} />
            </Campo>
            <Campo id={u + "fin"} label="Fecha límite">
              <Input id={u + "fin"} name="fechaLimite" type="date" required defaultValue={objetivo.fechaLimite} />
            </Campo>
          </div>
          <Pie pendiente={e.pendiente} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Reunión, visita o entrega ----------

export function EditarEvento({ evento, personas, mostrarVisibilidad }: { evento: Evento; personas: OpcionPersona[]; mostrarVisibilidad: boolean }) {
  const u = useId();
  const e = useEdicion(editarEvento);
  const presentes = new Set(evento.participanteIds);
  return (
    <Dialog open={e.abierto} onOpenChange={e.setAbierto}>
      <DialogTrigger asChild>
        <BotonLapiz etiqueta={`Editar "${evento.titulo}"`} />
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form action={e.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Editar registro</DialogTitle>
            <DialogDescription>Acá podés completar el acta después de la reunión.</DialogDescription>
          </DialogHeader>
          <input type="hidden" name="id" value={evento.id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id={u + "tipo"} label="Tipo">
              <Select name="tipo" defaultValue={evento.tipo}>
                <SelectTrigger id={u + "tipo"} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(TIPO_EVENTO_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo id={u + "fecha"} label="Fecha">
              <Input id={u + "fecha"} name="fecha" type="date" required defaultValue={evento.fecha} />
            </Campo>
          </div>
          <Campo id={u + "titulo"} label="Título">
            <Input id={u + "titulo"} name="titulo" required defaultValue={evento.titulo} />
          </Campo>
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">¿Quiénes participan?</legend>
            <div className="grid max-h-40 gap-2 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
              {personas.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm">
                  <Checkbox name="participanteIds" value={p.id} defaultChecked={presentes.has(p.id)} />
                  <span className="truncate">{p.nombre}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <Campo id={u + "resumen"} label="Acta o resumen">
            <Textarea id={u + "resumen"} name="resumen" rows={5} defaultValue={evento.resumen} />
          </Campo>
          <CampoVisibilidad mostrar={mostrarVisibilidad} defecto={evento.visibilidad} />
          <Pie pendiente={e.pendiente} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Documento (enlace) ----------

export function EditarEnlace({ archivo, mostrarVisibilidad, puedeCarpeta }: { archivo: Archivo; mostrarVisibilidad: boolean; puedeCarpeta: boolean }) {
  const u = useId();
  const e = useEdicion(editarEnlace);
  const [url, setUrl] = useState(archivo.url);
  const tipo = enlaceValido(url) ? TIPO_ENLACE_LABEL[tipoDeEnlace(url)] : null;
  const categorias = (Object.keys(CATEGORIA_ARCHIVO_LABEL) as CategoriaArchivo[]).filter(
    (c) => c !== "carpeta" || puedeCarpeta || archivo.categoria === "carpeta",
  );
  return (
    <Dialog open={e.abierto} onOpenChange={e.setAbierto}>
      <DialogTrigger asChild>
        <BotonLapiz etiqueta={`Editar "${archivo.nombre}"`} />
      </DialogTrigger>
      <DialogContent>
        <form action={e.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Editar documento</DialogTitle>
          </DialogHeader>
          <input type="hidden" name="id" value={archivo.id} />
          <Campo id={u + "url"} label="Enlace" ayuda={tipo ? `Detectado: ${tipo}` : "Pegá un enlace que empiece con https://"}>
            <Input id={u + "url"} name="url" type="url" required value={url} onChange={(ev) => setUrl(ev.target.value.trim())} />
          </Campo>
          <Campo id={u + "nombre"} label="Nombre">
            <Input id={u + "nombre"} name="nombre" defaultValue={archivo.nombre} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id={u + "cat"} label="¿Qué es?">
              <Select name="categoria" defaultValue={archivo.categoria}>
                <SelectTrigger id={u + "cat"} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categorias.map((c) => (
                    <SelectItem key={c} value={c}>
                      {CATEGORIA_ARCHIVO_LABEL[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo id={u + "estado"} label="Estado">
              <Select name="estado" defaultValue={archivo.estado}>
                <SelectTrigger id={u + "estado"} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="final">Versión final</SelectItem>
                  <SelectItem value="borrador">Borrador</SelectItem>
                </SelectContent>
              </Select>
            </Campo>
          </div>
          <CampoVisibilidad mostrar={mostrarVisibilidad} defecto={archivo.visibilidad} />
          <DialogFooter>
            <Button type="submit" disabled={e.pendiente || !tipo}>
              Guardar cambios
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Issue ----------

export function EditarIssue({ issue, personas, mostrarVisibilidad }: { issue: Issue; personas: OpcionPersona[]; mostrarVisibilidad: boolean }) {
  const u = useId();
  const e = useEdicion(editarIssue);
  return (
    <Dialog open={e.abierto} onOpenChange={e.setAbierto}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <PencilIcon /> Editar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form action={e.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Editar issue</DialogTitle>
            <DialogDescription>La definición del problema y el análisis se editan en cada paso.</DialogDescription>
          </DialogHeader>
          <input type="hidden" name="id" value={issue.id} />
          <Campo id={u + "titulo"} label="Título">
            <Input id={u + "titulo"} name="titulo" required defaultValue={issue.titulo} />
          </Campo>
          <Campo id={u + "resp"} label="Responsable de resolverlo">
            <SelectorPersona id={u + "resp"} personas={personas} defecto={issue.responsableId} />
          </Campo>
          <CampoVisibilidad mostrar={mostrarVisibilidad} defecto={issue.visibilidad} />
          <Pie pendiente={e.pendiente} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Cliente ----------

export function EditarCliente({ cliente }: { cliente: { id: string; nombre: string; rubro: string } }) {
  const u = useId();
  const e = useEdicion(editarCliente);
  return (
    <Dialog open={e.abierto} onOpenChange={e.setAbierto}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <PencilIcon /> Editar cliente
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form action={e.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Editar cliente</DialogTitle>
          </DialogHeader>
          <input type="hidden" name="id" value={cliente.id} />
          <Campo id={u + "nombre"} label="Nombre de la organización">
            <Input id={u + "nombre"} name="nombre" required defaultValue={cliente.nombre} />
          </Campo>
          <Campo id={u + "rubro"} label="Rubro (opcional)">
            <Input id={u + "rubro"} name="rubro" defaultValue={cliente.rubro} />
          </Campo>
          <Pie pendiente={e.pendiente} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Persona ----------

export function EditarPersona({ persona, esUnoMismo }: { persona: Persona; esUnoMismo: boolean }) {
  const u = useId();
  const e = useEdicion(editarPersona);
  const roles: Rol[] = persona.clienteId ? ["directivo", "integrante"] : ["admin", "consultor"];
  return (
    <Dialog open={e.abierto} onOpenChange={e.setAbierto}>
      <DialogTrigger asChild>
        <BotonLapiz etiqueta={`Editar a ${persona.nombre}`} />
      </DialogTrigger>
      <DialogContent>
        <form action={e.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Editar persona</DialogTitle>
            <DialogDescription>Si cambiás el email, pasa a ser el que usa para iniciar sesión.</DialogDescription>
          </DialogHeader>
          <input type="hidden" name="id" value={persona.id} />
          <Campo id={u + "nombre"} label="Nombre y apellido">
            <Input id={u + "nombre"} name="nombre" required defaultValue={persona.nombre} />
          </Campo>
          <Campo id={u + "email"} label="Email">
            <Input id={u + "email"} name="email" type="email" required defaultValue={persona.email} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id={u + "puesto"} label="Puesto (opcional)">
              <Input id={u + "puesto"} name="puesto" defaultValue={persona.puesto} />
            </Campo>
            <Campo id={u + "rol"} label="Rol" ayuda={esUnoMismo ? "No podés cambiar tu propio rol." : undefined}>
              {esUnoMismo ? (
                <>
                  <Input id={u + "rol"} value={ROL_LABEL[persona.rol]} disabled />
                  <input type="hidden" name="rol" value={persona.rol} />
                </>
              ) : (
                <Select name="rol" defaultValue={persona.rol}>
                  <SelectTrigger id={u + "rol"} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((r) => (
                      <SelectItem key={r} value={r}>
                        {ROL_LABEL[r]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Campo>
          </div>
          <Pie pendiente={e.pendiente} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Eliminar ----------

export function BotonEliminar({
  tipo,
  id,
  nombre,
  advertencia,
  texto,
  irA,
}: {
  tipo: TipoEliminable;
  id: string;
  /** Cómo se nombra lo que se elimina en la pregunta de confirmación. */
  nombre: string;
  /** Qué más se pierde (por ejemplo, las tareas de un objetivo). */
  advertencia?: string;
  /** Si viene, se muestra como botón con texto; si no, solo el ícono. */
  texto?: string;
  /** Página a la que ir después de eliminar (por ejemplo, al borrar la página que se está viendo). */
  irA?: string;
}) {
  const router = useRouter();
  const [pendiente, start] = useTransition();
  const [abierto, setAbierto] = useState(false);
  const confirmar = () =>
    start(async () => {
      const r = await eliminar(tipo, id);
      if (r.error) return void toast.error(r.error);
      toast.success(tipo === "persona" ? "Persona dada de baja" : "Eliminado");
      setAbierto(false);
      if (irA) router.push(irA);
    });

  return (
    <AlertDialog open={abierto} onOpenChange={setAbierto}>
      <AlertDialogTrigger asChild>
        {texto ? (
          <Button variant="outline" className="text-destructive hover:text-destructive">
            <Trash2Icon /> {texto}
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Eliminar ${nombre}`}
            title={`Eliminar ${nombre}`}
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2Icon />
          </Button>
        )}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{tipo === "persona" ? `¿Dar de baja a ${nombre}?` : `¿Eliminar ${nombre}?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {advertencia ? `${advertencia} ` : ""}
            Esta acción no se puede deshacer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pendiente}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            disabled={pendiente}
            className="bg-destructive text-white hover:bg-destructive/90"
            onClick={(ev) => {
              ev.preventDefault();
              confirmar();
            }}
          >
            {tipo === "persona" ? "Dar de baja" : "Eliminar"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
