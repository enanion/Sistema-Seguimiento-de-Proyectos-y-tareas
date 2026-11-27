import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { estaVencida, iniciales } from "@/lib/formato";
import { LockIcon } from "lucide-react";
import {
  ESTADO_ISSUE_LABEL,
  ESTADO_PROYECTO_LABEL,
  ESTADO_TAREA_LABEL,
  type EstadoIssue,
  type EstadoProyecto,
  type EstadoTarea,
  type Visibilidad,
} from "@/lib/types";

export function Encabezado({
  titulo,
  bajada,
  antetitulo,
  acciones,
}: {
  titulo: string;
  bajada?: React.ReactNode;
  antetitulo?: React.ReactNode;
  acciones?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {antetitulo && (
          <div className="mb-1 text-xs font-semibold tracking-wider text-brand-teal-dark uppercase">{antetitulo}</div>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-brand-navy md:text-3xl dark:text-foreground">{titulo}</h1>
        {bajada && <p className="mt-1 text-muted-foreground">{bajada}</p>}
      </div>
      {acciones && <div className="flex shrink-0 gap-2">{acciones}</div>}
    </div>
  );
}

const ESTILO_TAREA: Record<EstadoTarea, string> = {
  pendiente: "bg-muted text-muted-foreground border-border",
  en_curso: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-900",
  hecha: "bg-accent text-brand-teal-dark border-brand-teal-light dark:text-brand-teal-light",
};

export function EstadoTareaBadge({ estado, fechaLimite }: { estado: EstadoTarea; fechaLimite?: string }) {
  if (fechaLimite && estaVencida({ estado, fechaLimite })) {
    return (
      <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
        Vencida
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className={ESTILO_TAREA[estado]}>
      {ESTADO_TAREA_LABEL[estado]}
    </Badge>
  );
}

const ESTILO_PROYECTO: Record<EstadoProyecto, string> = {
  planificado: "bg-muted text-muted-foreground border-border",
  en_curso: "bg-accent text-brand-teal-dark border-brand-teal-light dark:text-brand-teal-light",
  pausado: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-200",
  finalizado: "bg-secondary text-brand-navy border-border dark:text-foreground",
};

export function EstadoProyectoBadge({ estado }: { estado: EstadoProyecto }) {
  return (
    <Badge variant="outline" className={ESTILO_PROYECTO[estado]}>
      {ESTADO_PROYECTO_LABEL[estado]}
    </Badge>
  );
}

export function BarraProgreso({ valor, className }: { valor: number; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Progress value={valor} className="h-2 [&>[data-slot=progress-indicator]]:bg-brand-teal" aria-label={`Avance ${valor}%`} />
      <span className="w-10 shrink-0 text-right text-sm font-medium tabular-nums">{valor}%</span>
    </div>
  );
}

export function AvatarPersona({ nombre, className }: { nombre: string; className?: string }) {
  return (
    <Avatar className={cn("size-7", className)} title={nombre}>
      <AvatarFallback className="bg-secondary text-[0.7rem] font-semibold text-brand-navy dark:text-foreground">
        {iniciales(nombre)}
      </AvatarFallback>
    </Avatar>
  );
}

export function Vacio({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed bg-background p-8 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export function VisibilidadBadge({ visibilidad, className }: { visibilidad: Visibilidad; className?: string }) {
  if (visibilidad !== "interno") return null;
  return (
    <Badge variant="outline" className={cn("gap-1 border-brand-navy/20 bg-brand-navy/5 text-brand-navy dark:text-foreground", className)} title="Solo lo ve el equipo BIORG">
      <LockIcon className="size-3" /> Interno
    </Badge>
  );
}

const ESTILO_ISSUE: Record<EstadoIssue, string> = {
  abierto: "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300",
  en_analisis: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-900",
  resuelto: "bg-accent text-brand-teal-dark border-brand-teal-light dark:text-brand-teal-light",
};

export function EstadoIssueBadge({ estado }: { estado: EstadoIssue }) {
  return (
    <Badge variant="outline" className={ESTILO_ISSUE[estado]}>
      {ESTADO_ISSUE_LABEL[estado]}
    </Badge>
  );
}
