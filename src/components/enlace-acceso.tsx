"use client";

import { useState, useTransition } from "react";
import { CheckIcon, CopyIcon, KeyRoundIcon, MessageCircleIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { generarEnlaceAcceso } from "@/app/acciones";

/** Muestra un enlace de acceso para copiar o mandar por WhatsApp. */
export function MostrarEnlace({
  enlace,
  nombre,
  invitacion,
  onClose,
}: {
  enlace: string | null;
  nombre: string;
  invitacion: boolean;
  onClose: () => void;
}) {
  const [copiado, setCopiado] = useState(false);
  const mensaje = invitacion
    ? `Hola ${nombre.split(" ")[0]}, te invito a la plataforma de seguimiento de proyectos de BIORG. Entrá con este enlace para elegir tu contraseña: ${enlace}`
    : `Hola ${nombre.split(" ")[0]}, este es tu enlace para entrar a la plataforma de BIORG y elegir tu contraseña: ${enlace}`;

  return (
    <Dialog open={!!enlace} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{invitacion ? `Invitación para ${nombre}` : `Enlace de acceso para ${nombre}`}</DialogTitle>
          <DialogDescription>
            Mandale este enlace. Al abrirlo, va a elegir su contraseña. Es personal, se puede usar una sola vez y vence en 24 horas.
          </DialogDescription>
        </DialogHeader>
        <Input readOnly value={enlace ?? ""} onFocus={(e) => e.target.select()} aria-label="Enlace de acceso" className="font-mono text-xs" />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            className="flex-1"
            onClick={async () => {
              await navigator.clipboard.writeText(mensaje);
              setCopiado(true);
              toast.success("Mensaje copiado. Pegalo en un email o chat.");
            }}
          >
            {copiado ? <CheckIcon /> : <CopyIcon />} Copiar mensaje
          </Button>
          <Button asChild className="flex-1 bg-[#128C7E] hover:bg-[#0f7a6d]">
            <a href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer">
              <MessageCircleIcon /> Enviar por WhatsApp
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Botón para generar un enlace nuevo de acceso para una persona ya cargada. */
export function BotonEnlaceAcceso({ personaId, nombre }: { personaId: string; nombre: string }) {
  const [enlace, setEnlace] = useState<string | null>(null);
  const [pendiente, start] = useTransition();
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        title={`Generar enlace de acceso para ${nombre}`}
        aria-label={`Generar enlace de acceso para ${nombre}`}
        disabled={pendiente}
        onClick={() =>
          start(async () => {
            const r = await generarEnlaceAcceso(personaId);
            if (r.error || !r.enlace) return void toast.error(r.error ?? "No se pudo generar el enlace");
            setEnlace(r.enlace);
          })
        }
      >
        <KeyRoundIcon />
      </Button>
      <MostrarEnlace enlace={enlace} nombre={nombre} invitacion={false} onClose={() => setEnlace(null)} />
    </>
  );
}
