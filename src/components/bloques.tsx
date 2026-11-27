// Bloques de servidor reutilizables: listas de tareas, archivos y comentarios.

import {
  ClipboardListIcon,
  ExternalLinkIcon,
  FileIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FolderIcon,
  GlobeIcon,
  MessageSquareIcon,
  PresentationIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AvatarPersona, EstadoTareaBadge, Vacio, VisibilidadBadge } from "@/components/comunes";
import { CheckTarea, FormComentario, type OpcionPersona } from "@/components/formularios";
import { BotonEliminar, EditarEnlace, EditarTarea } from "@/components/edicion";
import { avatarDe, getComentarios, nombreDe } from "@/lib/datos";
import { fecha, fechaHora } from "@/lib/formato";
import {
  CATEGORIA_ARCHIVO_LABEL,
  TIPO_ENLACE_LABEL,
  esBiorg,
  type Archivo,
  type Persona,
  type Tarea,
  type TipoEnlace,
  type TipoEntidad,
  type Visibilidad,
} from "@/lib/types";

export function ListaTareas({
  tareas,
  usuario,
  editable,
  personas = [],
  vacio = "Sin tareas todavía.",
}: {
  tareas: Tarea[];
  usuario: Persona;
  editable: boolean;
  /** Equipo del proyecto, para el formulario de edición. */
  personas?: OpcionPersona[];
  vacio?: string;
}) {
  if (tareas.length === 0) return <Vacio>{vacio}</Vacio>;
  return (
    <ul className="divide-y rounded-lg border bg-background">
      {tareas.map((t) => (
        <li key={t.id} className="flex items-start gap-3 px-3 py-2.5">
          <CheckTarea tareaId={t.id} estado={t.estado} titulo={t.titulo} habilitado={editable || t.responsableId === usuario.id} />
          <div className="min-w-0 flex-1">
            <p className={t.estado === "hecha" ? "text-muted-foreground line-through" : "font-medium"}>{t.titulo}</p>
            <p className="text-xs text-muted-foreground">
              {nombreDe(t.responsableId)} · {fecha(t.fechaLimite, true)}
            </p>
          </div>
          <VisibilidadBadge visibilidad={t.visibilidad} className="hidden sm:inline-flex" />
          <AvatarPersona {...avatarDe(t.responsableId)} className="hidden sm:flex" />
          <EstadoTareaBadge estado={t.estado} fechaLimite={t.fechaLimite} />
          {editable && personas.length > 0 && (
            <span className="-my-1 flex shrink-0">
              <EditarTarea tarea={t} personas={personas} mostrarVisibilidad={esBiorg(usuario)} />
              <BotonEliminar tipo="tarea" id={t.id} nombre={`la tarea "${t.titulo}"`} />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

const ICONO_ENLACE: Record<TipoEnlace, { icono: typeof FileIcon; color: string }> = {
  carpeta: { icono: FolderIcon, color: "text-amber-600" },
  doc: { icono: FileTextIcon, color: "text-blue-600" },
  hoja: { icono: FileSpreadsheetIcon, color: "text-green-700" },
  presentacion: { icono: PresentationIcon, color: "text-orange-600" },
  formulario: { icono: ClipboardListIcon, color: "text-purple-700" },
  drive: { icono: FileIcon, color: "text-brand-teal-dark" },
  pdf: { icono: FileTextIcon, color: "text-red-600" },
  web: { icono: GlobeIcon, color: "text-brand-teal-dark" },
};

export function IconoEnlace({ tipo, className }: { tipo: TipoEnlace; className?: string }) {
  const { icono: Icono, color } = ICONO_ENLACE[tipo];
  return <Icono className={`${color} ${className ?? "size-5"} shrink-0`} aria-label={TIPO_ENLACE_LABEL[tipo]} />;
}

export function ListaArchivos({
  archivos,
  vacio = "Sin documentos todavía.",
  mostrarCategoria = true,
  usuario,
  editable = false,
}: {
  archivos: Archivo[];
  vacio?: string;
  mostrarCategoria?: boolean;
  /** Si viene, muestra editar y eliminar en los documentos que la persona puede cambiar. */
  usuario?: Persona;
  /** Si la persona puede editar el proyecto (si no, solo lo que agregó ella). */
  editable?: boolean;
}) {
  if (archivos.length === 0) return <Vacio>{vacio}</Vacio>;
  return (
    <ul className="divide-y rounded-lg border bg-background">
      {archivos.map((a) => (
        <li key={a.id} className="flex items-center">
          <a
            href={a.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 hover:bg-muted/60"
            title={`Abrir en una pestaña nueva: ${a.url}`}
          >
            <IconoEnlace tipo={a.tipo} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium group-hover:underline">{a.nombre}</p>
              <p className="truncate text-xs text-muted-foreground">
                {mostrarCategoria ? `${CATEGORIA_ARCHIVO_LABEL[a.categoria]} · ` : `${TIPO_ENLACE_LABEL[a.tipo]} · `}
                {nombreDe(a.subidoPorId)} · {fecha(a.fecha)}
              </p>
            </div>
            {a.estado === "borrador" && (
              <Badge variant="outline" className="hidden border-dashed sm:inline-flex">
                Borrador
              </Badge>
            )}
            <VisibilidadBadge visibilidad={a.visibilidad} />
            <ExternalLinkIcon className="size-3.5 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100" />
          </a>
          {usuario && (editable || a.subidoPorId === usuario.id) && (
            <span className="flex shrink-0 pr-2">
              <EditarEnlace archivo={a} mostrarVisibilidad={esBiorg(usuario)} puedeCarpeta={editable} />
              <BotonEliminar tipo="archivo" id={a.id} nombre={`"${a.nombre}"`} advertencia="Se quita el enlace de la plataforma; el archivo en Drive no se toca." />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function Comentarios({
  entidad,
  entidadId,
  visibilidad,
  usuario,
}: {
  entidad: TipoEntidad;
  entidadId: string;
  /** Visibilidad del elemento comentado. */
  visibilidad: Visibilidad;
  usuario: Persona;
}) {
  const comentarios = getComentarios(usuario, entidad, entidadId);
  return (
    <section className="space-y-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <MessageSquareIcon className="size-4" /> Comentarios ({comentarios.length})
      </h3>
      {comentarios.length > 0 && (
        <ul className="space-y-3">
          {comentarios.map((c) => (
            <li
              key={c.id}
              className={
                c.visibilidad === "interno"
                  ? "flex gap-3 rounded-lg border border-dashed border-brand-navy/25 bg-brand-navy/[0.03] p-3"
                  : "flex gap-3 rounded-lg border bg-background p-3"
              }
            >
              <AvatarPersona {...avatarDe(c.autorId)} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{nombreDe(c.autorId)}</span>
                  {fechaHora(c.fecha)}
                  <VisibilidadBadge visibilidad={c.visibilidad} />
                </p>
                <p className="mt-1 text-sm whitespace-pre-line">{c.texto}</p>
              </div>
              {c.autorId === usuario.id && <BotonEliminar tipo="comentario" id={c.id} nombre="tu comentario" />}
            </li>
          ))}
        </ul>
      )}
      <FormComentario entidad={entidad} entidadId={entidadId} mostrarVisibilidad={esBiorg(usuario) && visibilidad !== "interno"} />
    </section>
  );
}
