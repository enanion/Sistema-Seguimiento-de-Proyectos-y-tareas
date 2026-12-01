"use client";

// Formularios de la ficha de cada persona: sus datos (contacto, facturación, documentos),
// sus ausencias y las notas internas del equipo BIORG.

import { useId, useState, useTransition } from "react";
import { CalendarOffIcon, CalendarPlusIcon, CheckIcon, ClockIcon, CopyIcon, PencilIcon, PlusIcon, SendIcon } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { guardarDatoPersona, nuevaAusencia, nuevaNotaPersona } from "@/app/acciones";
import { hoyISO } from "@/lib/formato";
import { DIAS_SEMANA, HORARIO_POR_DEFECTO, type Horario } from "@/lib/horario";
import {
  TIPO_DATO_AYUDA,
  TIPO_DATO_LABEL,
  TIPOS_DATO_ENLACE,
  TIPOS_DATO_ESPECIALES,
  type DatoPersona,
  type TipoDatoPersona,
  type Visibilidad,
} from "@/lib/types";

type Accion = (fd: FormData) => Promise<{ ok?: true; error?: string }>;

function useDialogo(accion: Accion, exito: string) {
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

function Campo({ id, label, ayuda, children }: { id: string; label: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {ayuda && <p className="text-xs text-muted-foreground">{ayuda}</p>}
    </div>
  );
}

/** En la ficha propia cualquiera elige si un dato lo ven todos o solo el equipo BIORG. */
function CampoQuienLoVe({ defecto = "compartido", esBiorg }: { defecto?: Visibilidad; esBiorg: boolean }) {
  const u = useId();
  return (
    <Campo
      id={u}
      label="¿Quién lo ve?"
      ayuda={esBiorg ? undefined : "Vos siempre lo ves. “Solo BIORG” lo oculta a la gente de tu organización."}
    >
      <Select name="visibilidad" defaultValue={defecto}>
        <SelectTrigger id={u} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="compartido">Todos los que pueden ver tu ficha</SelectItem>
          <SelectItem value="interno">Solo el equipo BIORG</SelectItem>
        </SelectContent>
      </Select>
    </Campo>
  );
}

const TEXTO_LARGO: TipoDatoPersona[] = ["presentacion", "facturacion", "otro"];

/** Agregar un dato a la ficha propia (sin "dato") o editar uno existente. */
export function DialogoDatoPersona({
  dato,
  tipos,
  esBiorg,
  texto = "Agregar",
  variante = "ghost",
}: {
  dato?: DatoPersona;
  /** Tipos que se ofrecen al agregar (por defecto, todos). */
  tipos?: TipoDatoPersona[];
  esBiorg: boolean;
  texto?: string;
  variante?: "ghost" | "outline" | "default";
}) {
  const u = useId();
  const d = useDialogo(guardarDatoPersona, dato ? "Dato actualizado" : "Dato agregado");
  const opciones = tipos ?? (Object.keys(TIPO_DATO_LABEL) as TipoDatoPersona[]).filter((t) => !TIPOS_DATO_ESPECIALES.includes(t));
  const [tipo, setTipo] = useState<TipoDatoPersona>(dato?.tipo ?? opciones[0]);
  const enlace = TIPOS_DATO_ENLACE.includes(tipo);
  const telefono = tipo === "whatsapp" || tipo === "telefono";

  return (
    <Dialog open={d.abierto} onOpenChange={d.setAbierto}>
      <DialogTrigger asChild>
        {dato ? (
          <Button variant="ghost" size="icon-sm" aria-label={`Editar ${TIPO_DATO_LABEL[dato.tipo]}`} title="Editar" className="text-muted-foreground hover:text-foreground">
            <PencilIcon />
          </Button>
        ) : (
          <Button variant={variante} size="sm" className={variante === "ghost" ? "text-brand-teal-dark" : undefined}>
            <PlusIcon /> {texto}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <form action={d.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{dato ? `Editar: ${TIPO_DATO_LABEL[dato.tipo]}` : "Agregar a mi ficha"}</DialogTitle>
            <DialogDescription>Solo vos podés cambiar tu ficha.</DialogDescription>
          </DialogHeader>
          {dato && <input type="hidden" name="id" value={dato.id} />}
          {opciones.length > 1 ? (
            <Campo id={u + "tipo"} label="¿Qué dato es?">
              <Select name="tipo" value={tipo} onValueChange={(v) => setTipo(v as TipoDatoPersona)}>
                <SelectTrigger id={u + "tipo"} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {opciones.map((t) => (
                    <SelectItem key={t} value={t}>
                      {TIPO_DATO_LABEL[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
          ) : (
            <input type="hidden" name="tipo" value={tipo} />
          )}
          <Campo id={u + "valor"} label={enlace ? "Enlace" : TIPO_DATO_LABEL[tipo]} ayuda={TIPO_DATO_AYUDA[tipo]}>
            {TEXTO_LARGO.includes(tipo) ? (
              <Textarea id={u + "valor"} name="valor" required rows={tipo === "presentacion" ? 3 : 4} defaultValue={dato?.valor} autoFocus />
            ) : (
              <Input
                id={u + "valor"}
                name="valor"
                required
                type={enlace ? "url" : telefono ? "tel" : "text"}
                placeholder={enlace ? "https://" : undefined}
                defaultValue={dato?.valor}
                autoFocus
              />
            )}
          </Campo>
          {tipo !== "presentacion" && (
            <Campo
              id={u + "etiqueta"}
              label={tipo === "documento" ? "Nombre del documento" : "Aclaración (opcional)"}
              ayuda={tipo === "documento" ? "Si lo dejás vacío, se usa el tipo de archivo." : "Por ejemplo: “Celular de la oficina”."}
            >
              <Input id={u + "etiqueta"} name="etiqueta" defaultValue={dato?.etiqueta} />
            </Campo>
          )}
          <CampoQuienLoVe defecto={dato?.visibilidad} esBiorg={esBiorg} />
          <DialogFooter>
            <Button type="submit" disabled={d.pendiente}>
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Días y franja horaria en que la persona toma reuniones (uno solo por persona). */
export function DialogoHorario({ horario }: { horario?: Horario }) {
  const u = useId();
  const d = useDialogo(guardarDatoPersona, "Horario guardado");
  const h = horario ?? HORARIO_POR_DEFECTO;
  return (
    <Dialog open={d.abierto} onOpenChange={d.setAbierto}>
      <DialogTrigger asChild>
        {horario ? (
          <Button variant="ghost" size="icon-sm" aria-label="Cambiar mi horario de reuniones" title="Cambiar" className="text-muted-foreground hover:text-foreground">
            <PencilIcon />
          </Button>
        ) : (
          <Button variant="ghost" size="sm" className="text-brand-teal-dark">
            <ClockIcon /> Cargar horario
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <form action={d.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>¿Cuándo tomás reuniones?</DialogTitle>
            <DialogDescription>Al buscar horario para una reunión, solo se proponen huecos dentro de esta franja.</DialogDescription>
          </DialogHeader>
          <input type="hidden" name="tipo" value="horario" />
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">Días</legend>
            <div className="flex flex-wrap gap-3">
              {DIAS_SEMANA.map((dia) => (
                <label key={dia.n} className="flex items-center gap-1.5 text-sm">
                  <Checkbox name="dias" value={String(dia.n)} defaultChecked={h.dias.includes(dia.n)} />
                  {dia.corto}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id={u + "desde"} label="Desde">
              <Input id={u + "desde"} name="desde" type="time" step={900} required defaultValue={h.desde} />
            </Campo>
            <Campo id={u + "hasta"} label="Hasta">
              <Input id={u + "hasta"} name="hasta" type="time" step={900} required defaultValue={h.hasta} />
            </Campo>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={d.pendiente}>
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Conectar un calendario (solo disponible/ocupado), con la guía para obtener la dirección. */
export function DialogoCalendario() {
  const u = useId();
  const d = useDialogo(guardarDatoPersona, "Calendario conectado");
  return (
    <Dialog open={d.abierto} onOpenChange={d.setAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-brand-teal-dark">
          <CalendarPlusIcon /> Conectar calendario
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form action={d.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Conectar un calendario</DialogTitle>
            <DialogDescription>
              Así la plataforma sabe cuándo estás ocupado y puede proponer reuniones en horarios libres. Solo se usa
              “ocupado” o “libre”: nadie ve los títulos ni los detalles de tus reuniones, y la dirección no se le muestra a nadie.
            </DialogDescription>
          </DialogHeader>
          <input type="hidden" name="tipo" value="calendario" />

          <details className="rounded-lg border bg-muted/40 p-3 text-sm" open>
            <summary className="cursor-pointer font-medium">Cómo obtener la dirección en Google Calendar</summary>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted-foreground">
              <li>
                Entrá a <span className="font-medium text-foreground">calendar.google.com</span> desde la computadora.
              </li>
              <li>
                A la izquierda, en <span className="font-medium text-foreground">Mis calendarios</span>, pasá el mouse sobre el
                calendario, tocá los tres puntitos y elegí <span className="font-medium text-foreground">Configuración y uso compartido</span>.
              </li>
              <li>
                En <span className="font-medium text-foreground">Permisos de acceso a los eventos</span>, tildá{" "}
                <span className="font-medium text-foreground">Hacer que esté disponible públicamente</span> y, al lado, elegí{" "}
                <span className="font-medium text-foreground">Ver solo información de disponible/ocupado (ocultar detalles)</span>.
              </li>
              <li>
                Bajá hasta <span className="font-medium text-foreground">Integrar el calendario</span> y copiá la{" "}
                <span className="font-medium text-foreground">Dirección pública en formato iCal</span> (termina en <code>.ics</code>).
              </li>
              <li>Pegala acá abajo.</li>
            </ol>
            <p className="mt-2 text-xs text-muted-foreground">
              ¿Tenés un calendario por cliente? Repetí estos pasos con cada uno y conectalos todos: se suman.
            </p>
          </details>
          <details className="rounded-lg border bg-muted/40 p-3 text-sm">
            <summary className="cursor-pointer font-medium">Si usás Outlook</summary>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted-foreground">
              <li>En Outlook en la web: Configuración → Calendario → Calendarios compartidos.</li>
              <li>
                En <span className="font-medium text-foreground">Publicar un calendario</span>, elegí el calendario y{" "}
                <span className="font-medium text-foreground">Puede ver cuándo estoy ocupado</span>, y tocá Publicar.
              </li>
              <li>Copiá el enlace <span className="font-medium text-foreground">ICS</span> y pegalo acá abajo.</li>
            </ol>
          </details>

          <Campo id={u + "valor"} label="Dirección en formato iCal">
            <Input id={u + "valor"} name="valor" required placeholder="https://calendar.google.com/calendar/ical/…/public/basic.ics" />
          </Campo>
          <Campo id={u + "etiqueta"} label="Nombre para reconocerlo" ayuda="Solo lo ves vos. Por ejemplo: “Metalúrgica” o “Personal”.">
            <Input id={u + "etiqueta"} name="etiqueta" placeholder="Ej.: Personal" />
          </Campo>
          <DialogFooter>
            <Button type="submit" disabled={d.pendiente}>
              {d.pendiente ? "Probando el calendario…" : "Conectar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Cargar un período sin disponibilidad (vacaciones, licencia, viaje). */
export function DialogoAusencia({ esBiorg }: { esBiorg: boolean }) {
  const u = useId();
  const d = useDialogo(nuevaAusencia, "Ausencia cargada");
  return (
    <Dialog open={d.abierto} onOpenChange={d.setAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-brand-teal-dark">
          <CalendarOffIcon /> Cargar ausencia
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form action={d.enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Cargar una ausencia</DialogTitle>
            <DialogDescription>Se muestra en tu ficha, en los equipos de proyecto y en el calendario.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id={u + "desde"} label="Desde">
              <Input id={u + "desde"} name="desde" type="date" required min={hoyISO()} />
            </Campo>
            <Campo id={u + "hasta"} label="Hasta (inclusive)">
              <Input id={u + "hasta"} name="hasta" type="date" required min={hoyISO()} />
            </Campo>
          </div>
          <Campo id={u + "motivo"} label="Motivo (opcional)">
            <Input id={u + "motivo"} name="motivo" placeholder="Ej.: Vacaciones" />
          </Campo>
          <CampoQuienLoVe esBiorg={esBiorg} />
          <DialogFooter>
            <Button type="submit" disabled={d.pendiente}>
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Nota interna del equipo BIORG sobre una persona. */
export function FormNotaPersona({ personaId }: { personaId: string }) {
  const [pendiente, start] = useTransition();
  const [texto, setTexto] = useState("");
  const enviar = (fd: FormData) =>
    start(async () => {
      const r = await nuevaNotaPersona(personaId, fd);
      if (r.error) return void toast.error(r.error);
      setTexto("");
    });
  return (
    <form action={enviar} className="grid gap-2">
      <Label htmlFor="nota-persona" className="sr-only">
        Nueva nota interna
      </Label>
      <Textarea
        id="nota-persona"
        name="texto"
        rows={2}
        required
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Algo que el equipo BIORG tenga que saber de esta persona…"
      />
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={pendiente || !texto.trim()}>
          <SendIcon /> Guardar nota
        </Button>
      </div>
    </form>
  );
}

/** Copia un texto (por ejemplo, los datos para facturar). */
export function BotonCopiar({ texto, etiqueta = "Copiar" }: { texto: string; etiqueta?: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={etiqueta}
      title={etiqueta}
      className="text-muted-foreground hover:text-foreground"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setCopiado(true);
          setTimeout(() => setCopiado(false), 1500);
        } catch {
          toast.error("No se pudo copiar");
        }
      }}
    >
      {copiado ? <CheckIcon /> : <CopyIcon />}
    </Button>
  );
}
