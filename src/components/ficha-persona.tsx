"use client";

// Formularios de la ficha de cada persona: sus datos (contacto, facturación, documentos),
// sus ausencias y las notas internas del equipo BIORG.

import { useId, useState, useTransition } from "react";
import { CalendarOffIcon, CheckIcon, CopyIcon, PencilIcon, PlusIcon, SendIcon } from "lucide-react";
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
import {
  TIPO_DATO_AYUDA,
  TIPO_DATO_LABEL,
  TIPOS_DATO_ENLACE,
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
  const opciones = tipos ?? (Object.keys(TIPO_DATO_LABEL) as TipoDatoPersona[]);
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
