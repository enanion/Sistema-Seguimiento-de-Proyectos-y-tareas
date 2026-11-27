"use client";

// Formularios y controles interactivos: tareas, objetivos, línea de tiempo, issues, archivos y comentarios.

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangleIcon, CalendarPlusIcon, LinkIcon, PlusIcon, SendIcon } from "lucide-react";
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
import {
  cambiarEstadoTarea,
  nuevaTarea,
  nuevoComentario,
  nuevoEvento,
  nuevoIssue,
  nuevoObjetivo,
  agregarEnlace,
} from "@/app/acciones";
import { enlaceValido, tipoDeEnlace } from "@/lib/formato";
import {
  CATEGORIA_ARCHIVO_LABEL,
  TIPO_ENLACE_LABEL,
  TIPO_EVENTO_LABEL,
  type CategoriaArchivo,
  type EstadoTarea,
  type TipoEntidad,
  type Visibilidad,
} from "@/lib/types";

export type OpcionPersona = { id: string; nombre: string; detalle: string };
export type Opcion = { id: string; nombre: string };

type Accion = (fd: FormData) => Promise<{ ok?: true; error?: string }>;

function useFormulario(accion: Accion, exito: string, alTerminar?: () => void) {
  const [abierto, setAbierto] = useState(false);
  const [pendiente, start] = useTransition();
  const enviar = (fd: FormData) =>
    start(async () => {
      const r = await accion(fd);
      if (r.error) return void toast.error(r.error);
      toast.success(exito);
      setAbierto(false);
      alTerminar?.();
    });
  return { abierto, setAbierto, pendiente, enviar };
}

// ---------- Campos reutilizables ----------

function Campo({ id, label, children, ayuda }: { id: string; label: string; children: React.ReactNode; ayuda?: string }) {
  return (
    <div className="grid min-w-0 gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {ayuda && <p className="text-xs text-muted-foreground">{ayuda}</p>}
    </div>
  );
}

function SelectorPersona({ id, personas, name = "responsableId", defecto }: { id: string; personas: OpcionPersona[]; name?: string; defecto?: string }) {
  return (
    <Select name={name} required defaultValue={defecto}>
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

/** Solo se muestra al equipo BIORG; la gente del cliente siempre crea contenido compartido. */
function CampoVisibilidad({ mostrar, defecto = "compartido" }: { mostrar: boolean; defecto?: Visibilidad }) {
  const u = useId();
  if (!mostrar) return null;
  return (
    <Campo id={u + "visibilidad"} label="¿Quién lo ve?">
      <Select name="visibilidad" defaultValue={defecto}>
        <SelectTrigger id={u + "visibilidad"} className="w-full">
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

function Ocultos({ valores }: { valores: Record<string, string | undefined> }) {
  return (
    <>
      {Object.entries(valores).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
    </>
  );
}

// ---------- Tareas ----------

export function CheckTarea({ tareaId, estado, titulo, habilitado }: { tareaId: string; estado: EstadoTarea; titulo: string; habilitado: boolean }) {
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

export function DialogoNuevaTarea({
  proyectoId,
  objetivoId,
  issueId,
  eventoId,
  contexto,
  personas,
  mostrarVisibilidad,
  textoBoton = "Agregar tarea",
}: {
  proyectoId: string;
  objetivoId?: string;
  issueId?: string;
  eventoId?: string;
  contexto: string;
  personas: OpcionPersona[];
  mostrarVisibilidad: boolean;
  textoBoton?: string;
}) {
  const u = useId();
  const f = useFormulario(nuevaTarea, "Tarea agregada");
  return (
    <Dialog open={f.abierto} onOpenChange={f.setAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-brand-teal-dark">
          <PlusIcon /> {textoBoton}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form action={f.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Nueva tarea</DialogTitle>
            <DialogDescription>{contexto}</DialogDescription>
          </DialogHeader>
          <Ocultos valores={{ proyectoId, objetivoId, issueId, eventoId }} />
          <Campo id={u + "titulo"} label="¿Qué hay que hacer?">
            <Input id={u + "titulo"} name="titulo" required autoFocus placeholder="Ej.: Relevar el proceso de compras" />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id={u + "responsableId"} label="Responsable">
              <SelectorPersona id={u + "responsableId"} personas={personas} />
            </Campo>
            <Campo id={u + "fechaLimite"} label="Fecha límite">
              <Input id={u + "fechaLimite"} name="fechaLimite" type="date" required />
            </Campo>
          </div>
          <CampoVisibilidad mostrar={mostrarVisibilidad} />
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

// ---------- Objetivos ----------

export function DialogoNuevoObjetivo({ proyectoId, personas }: { proyectoId: string; personas: OpcionPersona[] }) {
  const u = useId();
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
            <DialogDescription>Ponele el plazo que necesite. Después le agregás tareas y entregables.</DialogDescription>
          </DialogHeader>
          <Ocultos valores={{ proyectoId }} />
          <Campo id={u + "titulo"} label="Objetivo">
            <Input id={u + "titulo"} name="titulo" required autoFocus placeholder="Ej.: Documentar los procesos de planta" />
          </Campo>
          <Campo id={u + "descripcion"} label="Descripción (opcional)">
            <Textarea id={u + "descripcion"} name="descripcion" rows={3} />
          </Campo>
          <Campo id={u + "responsableId"} label="Responsable">
            <SelectorPersona id={u + "responsableId"} personas={personas} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id={u + "fechaInicio"} label="Inicio">
              <Input id={u + "fechaInicio"} name="fechaInicio" type="date" required />
            </Campo>
            <Campo id={u + "fechaLimite"} label="Fecha límite">
              <Input id={u + "fechaLimite"} name="fechaLimite" type="date" required />
            </Campo>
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

// ---------- Línea de tiempo ----------

export function DialogoNuevoEvento({
  proyectoId,
  personas,
  mostrarVisibilidad,
}: {
  proyectoId: string;
  personas: OpcionPersona[];
  mostrarVisibilidad: boolean;
}) {
  const u = useId();
  const f = useFormulario(nuevoEvento, "Registrado en la línea de tiempo");
  return (
    <Dialog open={f.abierto} onOpenChange={f.setAbierto}>
      <DialogTrigger asChild>
        <Button>
          <CalendarPlusIcon /> Registrar reunión o visita
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form action={f.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Nuevo registro en la línea de tiempo</DialogTitle>
            <DialogDescription>Puede ser algo que ya pasó o algo que está agendado.</DialogDescription>
          </DialogHeader>
          <Ocultos valores={{ proyectoId }} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id={u + "tipo"} label="Tipo">
              <Select name="tipo" defaultValue="reunion">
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
              <Input id={u + "fecha"} name="fecha" type="date" required />
            </Campo>
          </div>
          <Campo id={u + "titulo"} label="Título">
            <Input id={u + "titulo"} name="titulo" required placeholder="Ej.: Reunión semanal con gerencia" />
          </Campo>
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">¿Quiénes participan?</legend>
            <div className="grid max-h-40 gap-2 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
              {personas.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm">
                  <Checkbox name="participanteIds" value={p.id} />
                  <span className="truncate">{p.nombre}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <Campo id={u + "resumen"} label="Acta o resumen (opcional)" ayuda="Qué se habló y qué se decidió. Lo podés completar después.">
            <Textarea id={u + "resumen"} name="resumen" rows={4} />
          </Campo>
          <CampoVisibilidad mostrar={mostrarVisibilidad} />
          <DialogFooter>
            <Button type="submit" disabled={f.pendiente}>
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Issues ----------

export function DialogoNuevoIssue({
  proyectoId,
  tareas,
  personas,
  mostrarVisibilidad,
  tareaBloqueadaId,
  variante = "default",
}: {
  proyectoId: string;
  tareas: Opcion[];
  personas: OpcionPersona[];
  mostrarVisibilidad: boolean;
  tareaBloqueadaId?: string;
  variante?: "default" | "chico";
}) {
  const u = useId();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [pendiente, start] = useTransition();
  const enviar = (fd: FormData) =>
    start(async () => {
      const r = await nuevoIssue(fd);
      if (r.error) return void toast.error(r.error);
      toast.success("Issue creado. Ahora definí bien el problema.");
      setAbierto(false);
      router.push(`/issues/${r.id}`);
    });

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        {variante === "chico" ? (
          <Button variant="ghost" size="xs" className="text-amber-700">
            <AlertTriangleIcon /> Reportar bloqueo
          </Button>
        ) : (
          <Button variant="outline">
            <AlertTriangleIcon /> Reportar un problema
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <form action={enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Nuevo issue</DialogTitle>
            <DialogDescription>
              Algo que bloquea el avance. En el siguiente paso lo vas a definir con datos y evidencia.
            </DialogDescription>
          </DialogHeader>
          <Ocultos valores={{ proyectoId }} />
          <Campo id={u + "titulo"} label="Título corto">
            <Input id={u + "titulo"} name="titulo" required autoFocus placeholder="Ej.: Demoras en la entrega de pedidos" />
          </Campo>
          <Campo id={u + "real"} label="¿Qué está pasando?" ayuda="Describilo como un hecho: qué se vio o se midió, no una opinión.">
            <Textarea id={u + "real"} name="real" rows={3} placeholder="Ej.: 8 de los últimos 20 pedidos salieron con más de 2 días de atraso." />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id={u + "tareaBloqueadaId"} label="¿Qué tarea bloquea? (opcional)">
              <Select name="tareaBloqueadaId" defaultValue={tareaBloqueadaId}>
                <SelectTrigger id={u + "tareaBloqueadaId"} className="w-full min-w-0 [&>span]:truncate">
                  <SelectValue placeholder="Ninguna en particular" />
                </SelectTrigger>
                <SelectContent>
                  {tareas.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo id={u + "responsableId"} label="Responsable de resolverlo">
              <SelectorPersona id={u + "responsableId"} personas={personas} />
            </Campo>
          </div>
          <CampoVisibilidad mostrar={mostrarVisibilidad} />
          <DialogFooter>
            <Button type="submit" disabled={pendiente}>
              Crear issue
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Documentos (enlaces) ----------

export function DialogoAgregarEnlace({
  proyectoId,
  issueId,
  objetivoId,
  eventoId,
  categoria = "trabajo",
  categorias,
  mostrarVisibilidad,
  texto = "Agregar enlace",
  variante = "outline",
}: {
  proyectoId: string;
  issueId?: string;
  objetivoId?: string;
  eventoId?: string;
  categoria?: CategoriaArchivo;
  /** Categorías que se pueden elegir (por defecto, todas menos "carpeta"). */
  categorias?: CategoriaArchivo[];
  mostrarVisibilidad: boolean;
  texto?: string;
  variante?: "outline" | "default";
}) {
  const u = useId();
  const [url, setUrl] = useState("");
  const f = useFormulario(agregarEnlace, "Enlace agregado", () => setUrl(""));
  const opciones = categorias ?? (Object.keys(CATEGORIA_ARCHIVO_LABEL) as CategoriaArchivo[]).filter((c) => c !== "carpeta");
  const tipo = enlaceValido(url) ? TIPO_ENLACE_LABEL[tipoDeEnlace(url)] : null;

  return (
    <Dialog open={f.abierto} onOpenChange={f.setAbierto}>
      <DialogTrigger asChild>
        <Button variant={variante} size="sm">
          <LinkIcon /> {texto}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form action={f.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{texto}</DialogTitle>
            <DialogDescription>
              Pegá el enlace del documento o la carpeta (Google Drive, Docs, Sheets u otro). Quién puede abrirlo se define en Drive.
            </DialogDescription>
          </DialogHeader>
          <Ocultos valores={{ proyectoId, issueId, objetivoId, eventoId }} />
          <Campo id={u + "url"} label="Enlace" ayuda={tipo ? `Detectado: ${tipo}` : "Ej.: https://docs.google.com/document/d/…"}>
            <Input id={u + "url"} name="url" type="url" required autoFocus value={url} onChange={(e) => setUrl(e.target.value.trim())} placeholder="https://" />
          </Campo>
          <Campo id={u + "nombre"} label="Nombre" ayuda="Cómo se va a ver en la lista.">
            <Input id={u + "nombre"} name="nombre" placeholder="Ej.: Acta reunión semanal 12/12" />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            {opciones.length > 1 ? (
              <Campo id={u + "categoria"} label="¿Qué es?">
                <Select name="categoria" defaultValue={categoria}>
                  <SelectTrigger id={u + "categoria"} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {opciones.map((v) => (
                      <SelectItem key={v} value={v}>
                        {CATEGORIA_ARCHIVO_LABEL[v]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
            ) : (
              <input type="hidden" name="categoria" value={opciones[0]} />
            )}
            {categoria !== "carpeta" && (
              <Campo id={u + "estado"} label="Estado">
                <Select name="estado" defaultValue="final">
                  <SelectTrigger id={u + "estado"} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="final">Versión final</SelectItem>
                    <SelectItem value="borrador">Borrador</SelectItem>
                  </SelectContent>
                </Select>
              </Campo>
            )}
          </div>
          <CampoVisibilidad mostrar={mostrarVisibilidad} />
          <DialogFooter>
            <Button type="submit" disabled={f.pendiente || !tipo}>
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Comentarios ----------

export function FormComentario({
  entidad,
  entidadId,
  mostrarVisibilidad,
}: {
  entidad: TipoEntidad;
  entidadId: string;
  /** Falso para la gente del cliente o si el elemento ya es interno. */
  mostrarVisibilidad: boolean;
}) {
  const [pendiente, start] = useTransition();
  const [visibilidad, setVisibilidad] = useState<Visibilidad>("compartido");
  return (
    <form
      className="grid gap-2"
      action={(fd) =>
        start(async () => {
          const r = await nuevoComentario(entidad, entidadId, fd);
          if (r.error) return void toast.error(r.error);
          (document.getElementById(`comentario-${entidadId}`) as HTMLTextAreaElement | null)?.form?.reset();
        })
      }
    >
      <Label htmlFor={`comentario-${entidadId}`} className="sr-only">
        Comentario
      </Label>
      <Textarea id={`comentario-${entidadId}`} name="texto" rows={2} placeholder="Escribí un comentario…" required />
      <div className="flex items-center justify-between gap-2">
        {mostrarVisibilidad ? (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <Checkbox
              checked={visibilidad === "interno"}
              onCheckedChange={(v) => setVisibilidad(v ? "interno" : "compartido")}
            />
            Comentario interno (no lo ve el cliente)
            <input type="hidden" name="visibilidad" value={visibilidad} />
          </label>
        ) : (
          <span />
        )}
        <Button type="submit" size="sm" disabled={pendiente}>
          <SendIcon /> Comentar
        </Button>
      </div>
    </form>
  );
}
