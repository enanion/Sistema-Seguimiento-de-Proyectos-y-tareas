"use client";

// Buscar horario: formulario de búsqueda y botón para proponer la reunión en un hueco libre.

import { useId, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlusIcon, SearchIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { nuevoEvento } from "@/app/acciones";
import { DURACIONES, RANGOS, ZONA_HORARIA, fechaLocal, horaLocal } from "@/lib/horario";

type OpcionPersona = { id: string; nombre: string; detalle: string };
type OpcionProyecto = { id: string; nombre: string; equipo: OpcionPersona[] };

export function FormBuscarHorario({
  proyectos,
  inicial,
}: {
  proyectos: OpcionProyecto[];
  inicial: { proyectoId?: string; personaIds: string[]; duracion: number; dias: number; desde: string; minimo: string };
}) {
  const router = useRouter();
  const u = useId();
  const [pendiente, start] = useTransition();
  const [proyectoId, setProyectoId] = useState(inicial.proyectoId ?? "");
  const proyecto = proyectos.find((p) => p.id === proyectoId);
  const [elegidos, setElegidos] = useState<Set<string>>(new Set(inicial.personaIds));
  const [duracion, setDuracion] = useState(String(inicial.duracion));
  const [dias, setDias] = useState(String(inicial.dias));
  const [desde, setDesde] = useState(inicial.desde);

  const cambiarProyecto = (id: string) => {
    setProyectoId(id);
    // Al cambiar de proyecto se tilda a todo su equipo.
    setElegidos(new Set(proyectos.find((p) => p.id === id)?.equipo.map((x) => x.id) ?? []));
  };
  const alternar = (id: string, si: boolean) =>
    setElegidos((s) => {
      const n = new Set(s);
      if (si) n.add(id);
      else n.delete(id);
      return n;
    });

  const buscar = () => {
    if (!proyecto) return void toast.error("Elegí un proyecto");
    const ids = proyecto.equipo.filter((x) => elegidos.has(x.id)).map((x) => x.id);
    if (ids.length < 2) return void toast.error("Elegí al menos dos personas");
    const q = new URLSearchParams({ proyecto: proyecto.id, dur: duracion, dias, desde });
    for (const id of ids) q.append("p", id);
    start(() => router.push(`/buscar-horario?${q.toString()}`));
  };

  return (
    <div className="grid gap-5">
      <div className="grid gap-4 md:grid-cols-4">
        <div className="grid gap-2 md:col-span-2">
          <Label htmlFor={u + "proyecto"}>Proyecto</Label>
          <Select value={proyectoId} onValueChange={cambiarProyecto}>
            <SelectTrigger id={u + "proyecto"} className="w-full">
              <SelectValue placeholder="Elegí un proyecto" />
            </SelectTrigger>
            <SelectContent>
              {proyectos.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={u + "dur"}>Duración</Label>
          <Select value={duracion} onValueChange={setDuracion}>
            <SelectTrigger id={u + "dur"} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DURACIONES.map((d) => (
                <SelectItem key={d.min} value={String(d.min)}>
                  {d.texto}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={u + "dias"}>¿Cuándo?</Label>
          <Select value={dias} onValueChange={setDias}>
            <SelectTrigger id={u + "dias"} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RANGOS.map((r) => (
                <SelectItem key={r.dias} value={String(r.dias)}>
                  {r.texto}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {proyecto && (
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium">¿Quiénes tienen que estar?</legend>
          <div className="grid gap-2 rounded-lg border bg-background p-3 sm:grid-cols-2 lg:grid-cols-3">
            {proyecto.equipo.map((p) => (
              <label key={p.id} className="flex min-w-0 items-center gap-2 text-sm">
                <Checkbox checked={elegidos.has(p.id)} onCheckedChange={(v) => alternar(p.id, v === true)} />
                <span className="min-w-0 truncate">
                  {p.nombre} <span className="text-xs text-muted-foreground">· {p.detalle}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="flex flex-wrap items-end gap-4">
        <div className="grid gap-2">
          <Label htmlFor={u + "desde"}>Desde el día</Label>
          <Input id={u + "desde"} type="date" min={inicial.minimo} value={desde} onChange={(e) => setDesde(e.target.value || inicial.minimo)} className="w-44" />
        </div>
        <Button onClick={buscar} disabled={pendiente}>
          <SearchIcon /> {pendiente ? "Buscando…" : "Buscar horarios libres"}
        </Button>
      </div>
    </div>
  );
}

/** Enlace para crear el evento en Google Calendar con la fecha, la hora y los invitados ya cargados. */
function enlaceGoogle(titulo: string, inicio: number, fin: number, invitados: string[], detalle: string) {
  const f = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const q = new URLSearchParams({ action: "TEMPLATE", text: titulo, dates: `${f(inicio)}/${f(fin)}`, details: detalle, ctz: ZONA_HORARIA });
  if (invitados.length) q.set("add", invitados.join(","));
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

/** Elegir la hora dentro de un hueco libre y proponer la reunión. */
export function ProponerReunion({
  desde,
  hasta,
  duracion,
  invitados,
  participanteIds,
  proyecto,
  puedeRegistrar,
  etiqueta,
}: {
  desde: number;
  hasta: number;
  duracion: number;
  invitados: string[];
  participanteIds: string[];
  proyecto: { id: string; nombre: string };
  /** Si puede registrar la reunión en la línea de tiempo del proyecto. */
  puedeRegistrar: boolean;
  etiqueta: string;
}) {
  const u = useId();
  const [abierto, setAbierto] = useState(false);
  const [pendiente, start] = useTransition();
  const largo = duracion * 60000;
  const opciones = useMemo(() => {
    const r: number[] = [];
    for (let t = desde; t + largo <= hasta; t += 15 * 60000) r.push(t);
    return r;
  }, [desde, hasta, largo]);
  const [inicio, setInicio] = useState(String(opciones[0]));
  const [titulo, setTitulo] = useState(`Reunión: ${proyecto.nombre}`);
  const [registrar, setRegistrar] = useState(puedeRegistrar);

  const proponer = () => {
    const ini = Number(inicio);
    const fin = ini + largo;
    // Se abre primero Google Calendar (si se abre después de esperar, el navegador lo puede bloquear).
    window.open(enlaceGoogle(titulo, ini, fin, invitados, `Propuesta desde la plataforma de BIORG · ${proyecto.nombre}`), "_blank", "noopener");
    if (!registrar) return setAbierto(false);
    start(async () => {
      const fd = new FormData();
      fd.set("proyectoId", proyecto.id);
      fd.set("tipo", "reunion");
      fd.set("titulo", titulo);
      fd.set("fecha", fechaLocal(ini));
      fd.set("resumen", `Propuesta para las ${horaLocal(ini)} a ${horaLocal(fin)} h.`);
      fd.set("visibilidad", "compartido");
      for (const id of participanteIds) fd.append("participanteIds", id);
      const r = await nuevoEvento(fd);
      if (r.error) return void toast.error(r.error);
      toast.success("Reunión registrada en la línea de tiempo del proyecto");
      setAbierto(false);
    });
  };

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="rounded-full border border-brand-teal-light bg-accent px-3 py-1 text-sm font-medium text-brand-teal-dark hover:bg-brand-teal hover:text-white"
        >
          {etiqueta}
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Proponer la reunión</DialogTitle>
          <DialogDescription>
            Todos están libres entre las {horaLocal(desde)} y las {horaLocal(hasta)} h. Se abre Google Calendar con la invitación lista para mandar.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor={u + "titulo"}>Título</Label>
            <Input id={u + "titulo"} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={u + "inicio"}>Hora de inicio</Label>
            <Select value={inicio} onValueChange={setInicio}>
              <SelectTrigger id={u + "inicio"} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {opciones.map((t) => (
                  <SelectItem key={t} value={String(t)}>
                    {horaLocal(t)} a {horaLocal(t + largo)} h
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-muted-foreground">Invitados: {invitados.join(", ")}</p>
          {puedeRegistrar && (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={registrar} onCheckedChange={(v) => setRegistrar(v === true)} />
              Registrarla también en la línea de tiempo del proyecto
            </label>
          )}
        </div>
        <DialogFooter>
          <Button onClick={proponer} disabled={pendiente || !titulo.trim()}>
            <CalendarPlusIcon /> Abrir en Google Calendar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
