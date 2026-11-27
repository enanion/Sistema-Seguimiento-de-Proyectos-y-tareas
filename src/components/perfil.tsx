"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AvatarPersona, claseFondoAvatar } from "@/components/comunes";
import { guardarPerfil } from "@/app/acciones";
import { cn } from "@/lib/utils";
import { COLORES_AVATAR, type ColorAvatar, type Persona } from "@/lib/types";

const EMOJIS = [
  "😀", "😎", "🤓", "🙂", "🤠", "🧐", "😺", "🐶", "🦊", "🐼", "🦉", "🐝",
  "🌱", "🌻", "🌵", "🍀", "🌊", "🔥", "⭐", "⚡", "🌈", "☀️", "🌙", "❄️",
  "🚀", "🎯", "📈", "🧭", "🛠️", "💡", "🧩", "📌", "🎨", "🎵", "⚽", "☕",
  "👩‍💼", "👨‍💼", "👩‍🔧", "👨‍🔧", "👩‍⚕️", "👨‍⚕️", "👩‍🏭", "👨‍🏭", "🧑‍💻", "🧑‍🏫", "🦸", "🙌",
];

/** Ventana para elegir el avatar propio: emoji y color. */
export function DialogoPerfil({
  usuario,
  abierto,
  onAbiertoChange,
}: {
  usuario: Persona;
  abierto: boolean;
  onAbiertoChange: (v: boolean) => void;
}) {
  const [emoji, setEmoji] = useState(usuario.emoji ?? "");
  const [color, setColor] = useState<ColorAvatar | undefined>(usuario.color);
  const [pendiente, start] = useTransition();

  const guardar = () =>
    start(async () => {
      const fd = new FormData();
      fd.set("emoji", emoji);
      fd.set("color", color ?? "");
      const r = await guardarPerfil(fd);
      if (r.error) return void toast.error(r.error);
      toast.success("Perfil actualizado");
      onAbiertoChange(false);
    });

  return (
    <Dialog open={abierto} onOpenChange={onAbiertoChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Mi perfil</DialogTitle>
          <DialogDescription>Elegí un emoji y un color. Así te van a ver en las tareas, comentarios y equipos.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-4 rounded-lg bg-muted/50 p-3">
          <AvatarPersona nombre={usuario.nombre} emoji={emoji || undefined} color={color} className="size-14 text-2xl" />
          <div className="min-w-0">
            <p className="truncate font-medium">{usuario.nombre}</p>
            <p className="truncate text-sm text-muted-foreground">{usuario.email}</p>
          </div>
        </div>

        <div className="grid gap-2">
          <Label>Emoji</Label>
          <div className="grid grid-cols-8 gap-1 sm:grid-cols-12" role="group" aria-label="Emojis">
            {EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setEmoji(e)}
                aria-pressed={emoji === e}
                aria-label={`Usar ${e}`}
                className={cn(
                  "flex aspect-square items-center justify-center rounded-md text-xl hover:bg-accent",
                  emoji === e && "bg-accent ring-2 ring-brand-teal",
                )}
              >
                {e}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Input
              aria-label="Otro emoji"
              placeholder="O pegá otro emoji acá"
              value={EMOJIS.includes(emoji) ? "" : emoji}
              onChange={(e) => setEmoji(e.target.value.trim())}
              className="max-w-48"
            />
            {emoji && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setEmoji("")}>
                Usar mis iniciales
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-2">
          <Label>Color de fondo</Label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Colores">
            {COLORES_AVATAR.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-pressed={color === c}
                aria-label={`Color ${c}`}
                title={c}
                className={cn(
                  "size-8 rounded-full ring-offset-2 ring-offset-background",
                  claseFondoAvatar(c),
                  color === c && "ring-2 ring-brand-teal",
                )}
              />
            ))}
          </div>
        </div>

        <DialogFooter>
          <Button onClick={guardar} disabled={pendiente}>
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
