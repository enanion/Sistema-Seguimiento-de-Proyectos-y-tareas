import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon, LockIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Encabezado } from "@/components/comunes";
import { FiltrosCalendario } from "@/components/filtros-calendario";
import { getItemsCalendario, getProyectosVisibles, getUsuarioActual, type ItemCalendario } from "@/lib/datos";
import { hoyISO } from "@/lib/formato";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Calendario" };

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const fmtMes = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" });
const fmtDia = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

const iso = (d: Date) => d.toISOString().slice(0, 10);
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function agruparPorFecha(items: ItemCalendario[]): Map<string, ItemCalendario[]> {
  const m = new Map<string, ItemCalendario[]>();
  for (const i of items) m.set(i.fecha, [...(m.get(i.fecha) ?? []), i]);
  return m;
}

const ESTILO: Record<ItemCalendario["clase"], string> = {
  evento: "border-l-brand-teal bg-accent text-brand-navy dark:text-foreground",
  objetivo: "border-l-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  tarea: "border-l-brand-navy/60 bg-muted text-foreground",
  ausencia: "border-l-violet-500 bg-violet-50 text-violet-900 dark:bg-violet-950 dark:text-violet-100",
};

const ETIQUETA: Record<ItemCalendario["clase"], string> = {
  evento: "Reunión / visita",
  objetivo: "Vence objetivo",
  tarea: "Vence tarea",
  ausencia: "No disponible",
};

function Chip({ item, compacto }: { item: ItemCalendario; compacto?: boolean }) {
  return (
    <Link
      href={item.href}
      title={`${ETIQUETA[item.clase]}: ${item.titulo}\n${item.proyecto}${item.detalle ? ` · ${item.detalle}` : ""}`}
      className={cn(
        "block rounded border-l-[3px] px-1.5 py-0.5 hover:brightness-95",
        ESTILO[item.clase],
        item.vencido && "border-l-red-600 bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200",
        item.hecho && item.clase !== "evento" && "line-through opacity-60",
        compacto ? "truncate text-[11px] leading-4" : "text-sm",
      )}
    >
      {item.visibilidad === "interno" && <LockIcon className="mr-1 inline size-2.5" aria-label="Interno" />}
      {item.titulo}
      {!compacto && (
        <span className="block text-xs opacity-75">
          {ETIQUETA[item.clase]} · {item.proyecto}
          {item.detalle ? ` · ${item.detalle}` : ""}
        </span>
      )}
    </Link>
  );
}

export default async function CalendarioPage({ searchParams }: PageProps<"/calendario">) {
  const sp = await searchParams;
  const usuario = await getUsuarioActual();
  const proyectos = await getProyectosVisibles();

  const mesParam = typeof sp.mes === "string" && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : hoyISO().slice(0, 7);
  const [anio, mes] = mesParam.split("-").map(Number);
  const primero = new Date(Date.UTC(anio, mes - 1, 1));
  const ultimo = new Date(Date.UTC(anio, mes, 0));
  const inicioGrilla = new Date(primero);
  inicioGrilla.setUTCDate(1 - ((primero.getUTCDay() + 6) % 7));
  const finGrilla = new Date(ultimo);
  finGrilla.setUTCDate(ultimo.getUTCDate() + (6 - ((ultimo.getUTCDay() + 6) % 7)));

  const proyectoId = typeof sp.proyecto === "string" ? sp.proyecto : undefined;
  const items = getItemsCalendario(usuario, iso(inicioGrilla), iso(finGrilla), {
    proyectoId,
    soloMios: sp.mios === "1",
  });
  const porDia = agruparPorFecha(items);

  const dias: string[] = [];
  for (const d = new Date(inicioGrilla); d <= finGrilla; d.setUTCDate(d.getUTCDate() + 1)) dias.push(iso(d));

  const hoy = hoyISO();
  const mesActual = mesParam;
  const enlaceMes = (mesDestino: string) => {
    const q = new URLSearchParams();
    q.set("mes", mesDestino);
    if (proyectoId) q.set("proyecto", proyectoId);
    if (sp.mios === "1") q.set("mios", "1");
    return `/calendario?${q.toString()}`;
  };
  const desplazar = (n: number) => enlaceMes(iso(new Date(Date.UTC(anio, mes - 1 + n, 1))).slice(0, 7));
  const delMes = items.filter((i) => i.fecha.startsWith(mesActual));

  return (
    <>
      <Encabezado antetitulo="Calendario" titulo="Calendario" bajada="Reuniones, visitas, vencimientos de tareas y objetivos, y ausencias del equipo." />

      <div className="mb-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="icon" aria-label="Mes anterior">
            <Link href={desplazar(-1)}>
              <ChevronLeftIcon />
            </Link>
          </Button>
          <Button asChild variant="outline" size="icon" aria-label="Mes siguiente">
            <Link href={desplazar(1)}>
              <ChevronRightIcon />
            </Link>
          </Button>
          <h2 className="ml-2 text-xl font-semibold">{mayuscula(fmtMes.format(primero))}</h2>
          {mesActual !== hoy.slice(0, 7) && (
            <Button asChild variant="ghost" size="sm">
              <Link href={enlaceMes(hoy.slice(0, 7))}>Hoy</Link>
            </Button>
          )}
        </div>
        <FiltrosCalendario proyectos={proyectos.map((p) => ({ id: p.id, nombre: p.nombre }))} />
      </div>

      <div className="mb-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand-teal" /> Reunión / visita</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-amber-500" /> Vence objetivo</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand-navy/60" /> Vence tarea</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-violet-500" /> No disponible</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-red-600" /> Vencido</span>
      </div>

      {/* Grilla mensual (pantallas medianas y grandes) */}
      <div className="hidden overflow-hidden rounded-xl border bg-background md:block">
        <div className="grid grid-cols-7 border-b bg-muted/60 text-xs font-semibold text-muted-foreground">
          {DIAS.map((d) => (
            <div key={d} className="px-2 py-2">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {dias.map((d, i) => {
            const lista = porDia.get(d) ?? [];
            const fueraDeMes = !d.startsWith(mesActual);
            return (
              <div
                key={d}
                className={cn(
                  "min-h-28 border-b p-1.5",
                  i % 7 !== 6 && "border-r",
                  fueraDeMes && "bg-muted/30",
                )}
              >
                <div
                  className={cn(
                    "mb-1 flex size-6 items-center justify-center rounded-full text-xs",
                    d === hoy ? "bg-brand-teal font-bold text-white" : fueraDeMes ? "text-muted-foreground/60" : "text-muted-foreground",
                  )}
                >
                  {Number(d.slice(8))}
                </div>
                <div className="space-y-1">
                  {lista.slice(0, 3).map((it) => (
                    <Chip key={it.clase + it.id} item={it} compacto />
                  ))}
                  {lista.length > 3 && (
                    <details className="text-[11px]">
                      <summary className="cursor-pointer text-muted-foreground">+{lista.length - 3} más</summary>
                      <div className="mt-1 space-y-1">
                        {lista.slice(3).map((it) => (
                          <Chip key={it.clase + it.id} item={it} compacto />
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Agenda (celular) */}
      <div className="space-y-4 md:hidden">
        {delMes.length === 0 && <p className="text-sm text-muted-foreground">No hay nada este mes.</p>}
        {[...agruparPorFecha(delMes)].map(([dia, lista]) => (
          <section key={dia}>
            <h3 className={cn("mb-2 text-sm font-semibold", dia === hoy && "text-brand-teal-dark")}>
              {mayuscula(fmtDia.format(new Date(dia + "T00:00:00Z")))}
              {dia === hoy && " · Hoy"}
            </h3>
            <div className="space-y-1.5">
              {lista.map((it) => (
                <Chip key={it.clase + it.id} item={it} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
