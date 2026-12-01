// Botones de contacto de una persona (servidor): reservar reunión, WhatsApp, email y aviso de ausencia.

import Link from "next/link";
import { CalendarClockIcon, CalendarOffIcon, MailIcon, MessageCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fecha } from "@/lib/formato";
import type { Ausencia } from "@/lib/types";

/** Enlace de WhatsApp a partir de un número cargado con espacios, guiones o el + del país. */
export function enlaceWhatsapp(numero: string): string {
  return `https://wa.me/${numero.replace(/\D/g, "")}`;
}

/** Botón para reservar una videollamada con la agenda que cargó la persona. */
export function BotonReservar({ url, nombre, compacto = false }: { url: string; nombre: string; compacto?: boolean }) {
  const primerNombre = nombre.split(" ")[0];
  if (compacto) {
    return (
      <Button asChild variant="ghost" size="icon-sm" className="text-brand-teal-dark" title={`Reservar una reunión con ${primerNombre}`}>
        <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Reservar una reunión con ${nombre}`}>
          <CalendarClockIcon />
        </a>
      </Button>
    );
  }
  return (
    <Button asChild>
      <a href={url} target="_blank" rel="noopener noreferrer">
        <CalendarClockIcon /> Reservar reunión
      </a>
    </Button>
  );
}

export function BotonWhatsapp({ numero }: { numero: string }) {
  return (
    <Button asChild variant="outline">
      <a href={enlaceWhatsapp(numero)} target="_blank" rel="noopener noreferrer">
        <MessageCircleIcon /> WhatsApp
      </a>
    </Button>
  );
}

export function BotonEmail({ email }: { email: string }) {
  return (
    <Button asChild variant="outline">
      <a href={`mailto:${email}`}>
        <MailIcon /> Email
      </a>
    </Button>
  );
}

/** "De vacaciones hasta el 5 ene." o "Ausente del 22 dic. al 5 ene." */
export function textoAusencia(a: Ausencia, hoy: string): string {
  const motivo = a.motivo ? `${a.motivo}: ` : "";
  if (a.desde <= hoy) return `${motivo}no disponible hasta el ${fecha(a.hasta, true)}`;
  return a.desde === a.hasta
    ? `${motivo}no disponible el ${fecha(a.desde, true)}`
    : `${motivo}no disponible del ${fecha(a.desde, true)} al ${fecha(a.hasta, true)}`;
}

/** Aviso chico de ausencia, para listas de personas. */
export function AvisoAusencia({ ausencia, hoy, className }: { ausencia: Ausencia; hoy: string; className?: string }) {
  const actual = ausencia.desde <= hoy;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs",
        actual ? "text-violet-700 dark:text-violet-300" : "text-muted-foreground",
        className,
      )}
    >
      <CalendarOffIcon className="size-3 shrink-0" />
      {textoAusencia(ausencia, hoy)}
    </span>
  );
}

/** Nombre de una persona que lleva a su ficha. */
export function EnlacePersona({ id, nombre, className }: { id: string; nombre: string; className?: string }) {
  return (
    <Link href={`/personas/${id}`} className={cn("hover:underline", className)}>
      {nombre}
    </Link>
  );
}
