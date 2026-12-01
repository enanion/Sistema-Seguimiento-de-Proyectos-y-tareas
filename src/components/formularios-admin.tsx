"use client";

// Formularios de administración: clientes, personas y proyectos.

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2Icon, FolderPlusIcon, PencilIcon, UserPlusIcon } from "lucide-react";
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
import { guardarProyecto, nuevaPersona, nuevoCliente } from "@/app/acciones";
import { ESTADO_PROYECTO_LABEL, ROL_LABEL, type Proyecto, type Rol } from "@/lib/types";
import type { OpcionPersona } from "@/components/formularios";
import { MostrarEnlace } from "@/components/enlace-acceso";

function useDialogo(accion: (fd: FormData) => Promise<{ ok?: true; error?: string; id?: string }>, exito: string, despues?: (id?: string) => void) {
  const [abierto, setAbierto] = useState(false);
  const [pendiente, start] = useTransition();
  const enviar = (fd: FormData) =>
    start(async () => {
      const r = await accion(fd);
      if (r.error) return void toast.error(r.error);
      toast.success(exito);
      setAbierto(false);
      despues?.(r.id);
    });
  return { abierto, setAbierto, pendiente, enviar };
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

// ---------- Cliente ----------

export function DialogoNuevoCliente() {
  const u = useId();
  const d = useDialogo(nuevoCliente, "Cliente creado");
  return (
    <Dialog open={d.abierto} onOpenChange={d.setAbierto}>
      <DialogTrigger asChild>
        <Button>
          <Building2Icon /> Nuevo cliente
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form action={d.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Nuevo cliente</DialogTitle>
            <DialogDescription>Después le agregás las personas y los proyectos.</DialogDescription>
          </DialogHeader>
          <Campo id={u + "nombre"} label="Nombre de la organización">
            <Input id={u + "nombre"} name="nombre" required autoFocus />
          </Campo>
          <Campo id={u + "rubro"} label="Rubro (opcional)">
            <Input id={u + "rubro"} name="rubro" placeholder="Ej.: Industria, Salud, Alimentos" />
          </Campo>
          <DialogFooter>
            <Button type="submit" disabled={d.pendiente}>
              Crear cliente
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Persona ----------

export function DialogoNuevaPersona({
  clienteId,
  roles,
  titulo,
}: {
  /** Vacío para sumar al equipo BIORG. */
  clienteId?: string;
  roles: Rol[];
  titulo: string;
}) {
  const u = useId();
  const [invitada, setInvitada] = useState<{ nombre: string; enlace: string } | null>(null);
  const [nombre, setNombre] = useState("");
  const d = useDialogo(
    async (fd) => {
      const r = await nuevaPersona(fd);
      if (r.enlace) setInvitada({ nombre, enlace: r.enlace });
      return r;
    },
    "Persona agregada",
  );
  return (
    <>
    <MostrarEnlace enlace={invitada?.enlace ?? null} nombre={invitada?.nombre ?? ""} invitacion onClose={() => setInvitada(null)} />
    <Dialog open={d.abierto} onOpenChange={d.setAbierto}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <UserPlusIcon /> Agregar persona
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form action={d.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{titulo}</DialogTitle>
            <DialogDescription>
              Al guardar, vas a obtener un enlace para mandarle por WhatsApp o email, con el que elige su contraseña.
            </DialogDescription>
          </DialogHeader>
          {clienteId && <input type="hidden" name="clienteId" value={clienteId} />}
          <Campo id={u + "nombre"} label="Nombre y apellido">
            <Input id={u + "nombre"} name="nombre" required autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </Campo>
          <Campo id={u + "email"} label="Email">
            <Input id={u + "email"} name="email" type="email" required />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id={u + "puesto"} label="Puesto (opcional)">
              <Input id={u + "puesto"} name="puesto" placeholder="Ej.: Jefa de calidad" />
            </Campo>
            <Campo id={u + "rol"} label="Rol">
              <Select name="rol" defaultValue={roles[roles.length - 1]}>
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
            </Campo>
          </div>
          <ul className="space-y-1 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
            {roles.includes("directivo") && <li><strong>Directivo:</strong> ve todos los proyectos de su organización y puede editarlos.</li>}
            {roles.includes("integrante") && <li><strong>Integrante:</strong> ve los proyectos en los que participa y actualiza sus tareas.</li>}
            {roles.includes("consultor") && <li><strong>Consultor:</strong> ve y edita los proyectos de cuyo equipo forma parte.</li>}
            {roles.includes("admin") && <li><strong>Administrador:</strong> ve y edita todo, y gestiona clientes y personas.</li>}
          </ul>
          <DialogFooter>
            <Button type="submit" disabled={d.pendiente}>
              Agregar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    </>
  );
}

// ---------- Proyecto (crear o editar) ----------

export function DialogoProyecto({
  clienteId,
  proyecto,
  biorg,
  delCliente,
  nombreCliente,
}: {
  clienteId: string;
  /** Si viene, se edita; si no, se crea uno nuevo. */
  proyecto?: Proyecto;
  biorg: OpcionPersona[];
  delCliente: OpcionPersona[];
  nombreCliente: string;
}) {
  const u = useId();
  const router = useRouter();
  const d = useDialogo(guardarProyecto, proyecto ? "Proyecto actualizado" : "Proyecto creado", (id) => {
    if (!proyecto && id) router.push(`/proyectos/${id}`);
  });
  const equipo = new Set(proyecto?.participanteIds ?? []);
  const roles = proyecto?.rolesEquipo ?? {};

  return (
    <Dialog open={d.abierto} onOpenChange={d.setAbierto}>
      <DialogTrigger asChild>
        {proyecto ? (
          <Button variant="outline">
            <PencilIcon /> Editar proyecto y equipo
          </Button>
        ) : (
          <Button>
            <FolderPlusIcon /> Nuevo proyecto
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <form action={d.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{proyecto ? "Editar proyecto" : "Nuevo proyecto"}</DialogTitle>
            <DialogDescription>Cliente: {nombreCliente}</DialogDescription>
          </DialogHeader>
          <input type="hidden" name="clienteId" value={clienteId} />
          {proyecto && <input type="hidden" name="proyectoId" value={proyecto.id} />}

          <Campo id={u + "nombre"} label="Nombre del proyecto">
            <Input id={u + "nombre"} name="nombre" required defaultValue={proyecto?.nombre} placeholder="Ej.: Implementación EOS" />
          </Campo>
          <Campo id={u + "descripcion"} label="Descripción">
            <Textarea id={u + "descripcion"} name="descripcion" rows={2} defaultValue={proyecto?.descripcion} placeholder="¿Qué se busca lograr?" />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo id={u + "estado"} label="Estado">
              <Select name="estado" defaultValue={proyecto?.estado ?? "planificado"}>
                <SelectTrigger id={u + "estado"} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ESTADO_PROYECTO_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo id={u + "fechaInicio"} label="Inicio">
              <Input id={u + "fechaInicio"} name="fechaInicio" type="date" required defaultValue={proyecto?.fechaInicio} />
            </Campo>
            <Campo id={u + "fechaFin"} label="Fin estimado">
              <Input id={u + "fechaFin"} name="fechaFin" type="date" required defaultValue={proyecto?.fechaFin} />
            </Campo>
          </div>
          <Campo id={u + "responsableId"} label="Responsable del proyecto" ayuda="Se suma automáticamente al equipo.">
            <Select name="responsableId" required defaultValue={proyecto?.responsableId}>
              <SelectTrigger id={u + "responsableId"} className="w-full">
                <SelectValue placeholder="Elegí a alguien de BIORG" />
              </SelectTrigger>
              <SelectContent>
                {biorg.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nombre} <span className="text-muted-foreground">· {p.detalle}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Campo>

          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">Equipo del proyecto</legend>
            <p className="text-xs text-muted-foreground">
              Solo las personas del equipo ven el proyecto (además del administrador y los directivos del cliente). Al lado de
              cada uno podés anotar su rol en este proyecto (opcional).
            </p>
            <datalist id={u + "roles"}>
              {["Consultor líder", "Consultora líder", "Apoyo", "Referente del cliente", "Sponsor", "Dueño del proceso"].map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { titulo: "BIORG", lista: biorg },
                { titulo: nombreCliente, lista: delCliente },
              ].map((g) => (
                <div key={g.titulo} className="rounded-lg border p-3">
                  <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{g.titulo}</p>
                  {g.lista.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">Todavía no hay personas cargadas.</p>
                  ) : (
                    <div className="grid max-h-56 gap-2 overflow-y-auto">
                      {g.lista.map((p) => (
                        <div key={p.id} className="flex items-center gap-2">
                          <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                            <Checkbox name="participanteIds" value={p.id} defaultChecked={equipo.has(p.id)} />
                            <span className="min-w-0 truncate" title={p.detalle}>
                              {p.nombre}
                            </span>
                          </label>
                          <Input
                            name={`rol_${p.id}`}
                            defaultValue={roles[p.id]}
                            list={u + "roles"}
                            maxLength={80}
                            placeholder="Rol"
                            aria-label={`Rol de ${p.nombre} en el proyecto`}
                            className="h-7 w-28 shrink-0 text-xs sm:w-32"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </fieldset>

          <DialogFooter>
            <Button type="submit" disabled={d.pendiente}>
              {proyecto ? "Guardar cambios" : "Crear proyecto"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
