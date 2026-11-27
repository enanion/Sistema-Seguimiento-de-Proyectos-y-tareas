"use client";

import { useId, useState, useTransition } from "react";
import { CheckCircle2Icon, PencilIcon, PlusIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cambiarEstadoIssue, guardarAnalisis, guardarDefinicion } from "@/app/acciones";
import {
  CAMPOS_DEFINICION,
  ESTADO_ISSUE_LABEL,
  ORIGEN_PROBLEMA_LABEL,
  type DefinicionProblema,
  type EstadoIssue,
} from "@/lib/types";

function useGuardar(accion: (fd: FormData) => Promise<{ ok?: true; error?: string }>, exito: string, alTerminar: () => void) {
  const [pendiente, start] = useTransition();
  const enviar = (fd: FormData) =>
    start(async () => {
      const r = await accion(fd);
      if (r.error) return void toast.error(r.error);
      toast.success(exito);
      alTerminar();
    });
  return { pendiente, enviar };
}

// ---------- Paso 1: definición ----------

export function DefinicionProblemaEditor({
  issueId,
  definicion,
  editable,
}: {
  issueId: string;
  definicion: DefinicionProblema;
  editable: boolean;
}) {
  const u = useId();
  const vacia = CAMPOS_DEFINICION.every((c) => !definicion[c.campo]) && !definicion.origen;
  const [editando, setEditando] = useState(editable && vacia);
  const g = useGuardar(guardarDefinicion.bind(null, issueId), "Definición guardada", () => setEditando(false));

  if (!editando) {
    return (
      <div className="space-y-4">
        <dl className="grid gap-4 sm:grid-cols-2">
          {CAMPOS_DEFINICION.map((c) => (
            <div key={c.campo} className={c.campo === "real" || c.campo === "esperado" ? "sm:col-span-1" : ""}>
              <dt className="text-xs font-medium text-muted-foreground">{c.label}</dt>
              <dd className={definicion[c.campo] ? "mt-0.5 text-sm" : "mt-0.5 text-sm text-muted-foreground italic"}>
                {definicion[c.campo] || "Sin completar"}
              </dd>
            </div>
          ))}
          <div>
            <dt className="text-xs font-medium text-muted-foreground">¿Cómo se detectó?</dt>
            <dd className={definicion.origen ? "mt-0.5 text-sm" : "mt-0.5 text-sm text-muted-foreground italic"}>
              {definicion.origen ? ORIGEN_PROBLEMA_LABEL[definicion.origen] : "Sin completar"}
            </dd>
          </div>
        </dl>
        {editable && (
          <Button variant="outline" size="sm" onClick={() => setEditando(true)}>
            <PencilIcon /> Editar definición
          </Button>
        )}
      </div>
    );
  }

  return (
    <form action={g.enviar} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {CAMPOS_DEFINICION.map((c) => (
          <div key={c.campo} className="grid gap-1.5">
            <Label htmlFor={u + c.campo}>{c.label}</Label>
            <Textarea id={u + c.campo} name={c.campo} rows={2} defaultValue={definicion[c.campo]} />
            <p className="text-xs text-muted-foreground">{c.ayuda}</p>
          </div>
        ))}
        <div className="grid content-start gap-1.5">
          <Label htmlFor={u + "origen"}>¿Cómo se detectó?</Label>
          <Select name="origen" defaultValue={definicion.origen || undefined}>
            <SelectTrigger id={u + "origen"} className="w-full">
              <SelectValue placeholder="Elegí una opción" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(ORIGEN_PROBLEMA_LABEL).map(([v, l]) => (
                <SelectItem key={v} value={v}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">Si viene de un comentario, conviene verificarlo antes de analizar causas.</p>
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={g.pendiente}>
          Guardar definición
        </Button>
        {!vacia && (
          <Button type="button" variant="ghost" onClick={() => setEditando(false)}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}

// ---------- Paso 2 y 3: 5 porqués y causa raíz ----------

export function AnalisisEditor({
  issueId,
  porques,
  causaRaiz,
  editable,
}: {
  issueId: string;
  porques: string[];
  causaRaiz: string;
  editable: boolean;
}) {
  const u = useId();
  const [editando, setEditando] = useState(false);
  const [filas, setFilas] = useState<string[]>(porques.length ? porques : [""]);
  const g = useGuardar(guardarAnalisis.bind(null, issueId), "Análisis guardado", () => setEditando(false));

  if (!editando) {
    return (
      <div className="space-y-4">
        {porques.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">Todavía no se analizaron las causas.</p>
        ) : (
          <ol className="space-y-2">
            {porques.map((p, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-brand-teal-dark">
                  {i + 1}
                </span>
                <span className="text-sm">{p}</span>
              </li>
            ))}
          </ol>
        )}
        <div className="rounded-lg border border-brand-teal-light bg-accent/60 p-3">
          <p className="text-xs font-semibold tracking-wide text-brand-teal-dark uppercase">Causa raíz</p>
          <p className={causaRaiz ? "mt-1 text-sm font-medium" : "mt-1 text-sm text-muted-foreground italic"}>
            {causaRaiz || "Sin definir"}
          </p>
        </div>
        {editable && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setFilas(porques.length ? porques : [""]);
              setEditando(true);
            }}
          >
            <PencilIcon /> {porques.length ? "Editar análisis" : "Empezar los 5 porqués"}
          </Button>
        )}
      </div>
    );
  }

  return (
    <form action={g.enviar} className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Partí del problema definido y preguntá <strong>¿por qué?</strong> hasta llegar a algo que se pueda resolver. No hace falta llegar a cinco.
      </p>
      <ol className="space-y-2">
        {filas.map((valor, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-brand-teal-dark">
              {i + 1}
            </span>
            <Label htmlFor={`${u}porque-${i}`} className="sr-only">
              Porqué {i + 1}
            </Label>
            <Input
              id={`${u}porque-${i}`}
              name="porque"
              value={valor}
              onChange={(e) => setFilas((f) => f.map((x, j) => (j === i ? e.target.value : x)))}
              placeholder={i === 0 ? "¿Por qué pasa el problema? Porque…" : "¿Y por qué pasa eso? Porque…"}
            />
            {filas.length > 1 && (
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Quitar" onClick={() => setFilas((f) => f.filter((_, j) => j !== i))}>
                <XIcon />
              </Button>
            )}
          </li>
        ))}
      </ol>
      {filas.length < 5 && (
        <Button type="button" variant="ghost" size="sm" onClick={() => setFilas((f) => [...f, ""])}>
          <PlusIcon /> Agregar otro porqué
        </Button>
      )}
      <div className="grid gap-1.5">
        <Label htmlFor={u + "causaRaiz"}>Causa raíz</Label>
        <Textarea id={u + "causaRaiz"} name="causaRaiz" rows={2} defaultValue={causaRaiz} placeholder="La causa sobre la que vamos a actuar." />
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={g.pendiente}>
          Guardar análisis
        </Button>
        <Button type="button" variant="ghost" onClick={() => setEditando(false)}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

export function CambiarEstadoIssue({ issueId, estado }: { issueId: string; estado: EstadoIssue }) {
  const [pendiente, start] = useTransition();
  const cambiar = (nuevo: EstadoIssue) =>
    start(async () => {
      const r = await cambiarEstadoIssue(issueId, nuevo);
      if (r.error) toast.error(r.error);
      else toast.success(`Issue: ${ESTADO_ISSUE_LABEL[nuevo]}`);
    });
  return estado === "resuelto" ? (
    <Button variant="outline" disabled={pendiente} onClick={() => cambiar("en_analisis")}>
      Reabrir
    </Button>
  ) : (
    <Button disabled={pendiente} onClick={() => cambiar("resuelto")}>
      <CheckCircle2Icon /> Marcar como resuelto
    </Button>
  );
}
