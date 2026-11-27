// Bloques de servidor reutilizables: listas de tareas, archivos y comentarios.

import { FileCodeIcon, FileIcon, FileImageIcon, FileSpreadsheetIcon, FileTextIcon, MessageSquareIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AvatarPersona, EstadoTareaBadge, Vacio, VisibilidadBadge } from "@/components/comunes";
import { CheckTarea, FormComentario } from "@/components/formularios";
import { getComentarios, nombreDe } from "@/lib/datos";
import { fecha, fechaHora, tamano } from "@/lib/formato";
import { CATEGORIA_ARCHIVO_LABEL, esBiorg, type Archivo, type Persona, type Tarea, type TipoEntidad, type Visibilidad } from "@/lib/types";

export function ListaTareas({
  tareas,
  usuario,
  editable,
  vacio = "Sin tareas todavía.",
}: {
  tareas: Tarea[];
  usuario: Persona;
  editable: boolean;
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
          <AvatarPersona nombre={nombreDe(t.responsableId)} className="hidden sm:flex" />
          <EstadoTareaBadge estado={t.estado} fechaLimite={t.fechaLimite} />
        </li>
      ))}
    </ul>
  );
}

const ICONO_ARCHIVO: Record<Archivo["tipo"], typeof FileIcon> = {
  pdf: FileTextIcon,
  word: FileTextIcon,
  excel: FileSpreadsheetIcon,
  html: FileCodeIcon,
  imagen: FileImageIcon,
  otro: FileIcon,
};

export function ListaArchivos({
  archivos,
  vacio = "Sin archivos todavía.",
  mostrarCategoria = true,
}: {
  archivos: Archivo[];
  vacio?: string;
  mostrarCategoria?: boolean;
}) {
  if (archivos.length === 0) return <Vacio>{vacio}</Vacio>;
  return (
    <ul className="divide-y rounded-lg border bg-background">
      {archivos.map((a) => {
        const Icono = ICONO_ARCHIVO[a.tipo];
        return (
          <li key={a.id} className="flex items-center gap-3 px-3 py-2.5">
            <Icono className="size-5 shrink-0 text-brand-teal-dark" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{a.nombre}</p>
              <p className="truncate text-xs text-muted-foreground">
                {mostrarCategoria && `${CATEGORIA_ARCHIVO_LABEL[a.categoria]} · `}
                {nombreDe(a.subidoPorId)} · {fecha(a.fecha)} · {tamano(a.tamanoKb)}
              </p>
            </div>
            {a.estado === "borrador" && (
              <Badge variant="outline" className="hidden border-dashed sm:inline-flex">
                Borrador
              </Badge>
            )}
            <VisibilidadBadge visibilidad={a.visibilidad} />
          </li>
        );
      })}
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
              <AvatarPersona nombre={nombreDe(c.autorId)} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{nombreDe(c.autorId)}</span>
                  {fechaHora(c.fecha)}
                  <VisibilidadBadge visibilidad={c.visibilidad} />
                </p>
                <p className="mt-1 text-sm whitespace-pre-line">{c.texto}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <FormComentario entidad={entidad} entidadId={entidadId} mostrarVisibilidad={esBiorg(usuario) && visibilidad !== "interno"} />
    </section>
  );
}
