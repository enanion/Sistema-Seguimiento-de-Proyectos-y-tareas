import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlertTriangleIcon, CalendarCheckIcon, CalendarOffIcon, CheckIcon, ClockIcon, UsersIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Encabezado, Vacio } from "@/components/comunes";
import { FormBuscarHorario, ProponerReunion } from "@/components/buscar-horario";
import { buscarHorario, hoyArgentina, type Ventana } from "@/lib/disponibilidad";
import { getEquipo, getProyectosVisibles, getUsuarioActual, opcionPersona, puedeEditarProyecto } from "@/lib/datos";
import { DURACIONES, ZONA_HORARIA, horaLocal, textoHorario } from "@/lib/horario";
import type { Persona, Proyecto } from "@/lib/types";

export const metadata: Metadata = { title: "Buscar horario" };

const fmtDia = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const nombreDia = (fecha: string) => {
  const t = fmtDia.format(new Date(fecha + "T12:00:00Z"));
  return t.charAt(0).toUpperCase() + t.slice(1);
};

function agruparPorDia<T extends Ventana>(lista: T[]): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const v of lista) m.set(v.dia, [...(m.get(v.dia) ?? []), v]);
  return [...m];
}

export default async function BuscarHorarioPage({ searchParams }: PageProps<"/buscar-horario">) {
  const [usuario, sp] = await Promise.all([getUsuarioActual(), searchParams]);
  const proyectos = await getProyectosVisibles();
  const hoy = hoyArgentina();

  const pedido = typeof sp.proyecto === "string" ? sp.proyecto : undefined;
  const proyecto = proyectos.find((p) => p.id === pedido) ?? (proyectos.length === 1 ? proyectos[0] : undefined);
  const equipo = proyecto ? getEquipo(proyecto) : [];
  // Solo gente del equipo del proyecto (que el usuario puede ver, porque ve el proyecto).
  const pedidos = (Array.isArray(sp.p) ? sp.p : typeof sp.p === "string" ? [sp.p] : []).filter((id) => equipo.some((x) => x.id === id));
  const elegidos = equipo.filter((x) => pedidos.includes(x.id));
  const duracion = DURACIONES.some((d) => String(d.min) === sp.dur) ? Number(sp.dur) : 60;
  const dias = ["7", "14", "21"].includes(String(sp.dias)) ? Number(sp.dias) : 14;
  const desde = typeof sp.desde === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.desde) && sp.desde >= hoy ? sp.desde : hoy;
  const buscar = !!proyecto && elegidos.length >= 2;

  return (
    <>
      <Encabezado
        antetitulo="Reuniones"
        titulo="Buscar horario"
        bajada="Encontrá los horarios en que todos están libres, según sus calendarios conectados y su horario de reuniones."
      />
      <Card className="mb-6">
        <CardContent>
          {proyectos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todavía no participás en ningún proyecto.</p>
          ) : (
            <FormBuscarHorario
              key={proyecto?.id}
              proyectos={proyectos.map((p) => ({ id: p.id, nombre: p.nombre, equipo: getEquipo(p).map(opcionPersona) }))}
              inicial={{
                proyectoId: proyecto?.id,
                personaIds: buscar ? elegidos.map((x) => x.id) : equipo.map((x) => x.id),
                duracion,
                dias,
                desde,
                minimo: hoy,
              }}
            />
          )}
        </CardContent>
      </Card>

      {buscar && (
        <Suspense key={JSON.stringify([proyecto.id, pedidos, duracion, dias, desde])} fallback={<Cargando />}>
          <Resultados
            proyecto={proyecto}
            personas={elegidos}
            desde={desde}
            dias={dias}
            duracion={duracion}
            puedeRegistrar={puedeEditarProyecto(usuario, proyecto)}
          />
        </Suspense>
      )}
    </>
  );
}

function Cargando() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Buscando horarios">
      <p className="text-sm text-muted-foreground">Leyendo los calendarios…</p>
      <Skeleton className="h-24" />
      <Skeleton className="h-40" />
    </div>
  );
}

async function Resultados({
  proyecto,
  personas,
  desde,
  dias,
  duracion,
  puedeRegistrar,
}: {
  proyecto: Proyecto;
  personas: Persona[];
  desde: string;
  dias: number;
  duracion: number;
  puedeRegistrar: boolean;
}) {
  const r = await buscarHorario(personas, desde, dias, duracion);
  const nombre = (id: string) => r.personas.find((p) => p.id === id)?.nombre ?? "";
  const invitados = r.personas.map((p) => p.email);
  const proponer = (v: Ventana, ids: string[]) => (
    <ProponerReunion
      key={v.desde}
      desde={v.desde}
      hasta={v.hasta}
      duracion={duracion}
      invitados={invitados.filter((_, i) => ids.includes(r.personas[i].id))}
      participanteIds={ids}
      proyecto={{ id: proyecto.id, nombre: proyecto.nombre }}
      puedeRegistrar={puedeRegistrar}
      etiqueta={`${horaLocal(v.desde)} – ${horaLocal(v.hasta)}`}
    />
  );
  const todos = r.personas.map((p) => p.id);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="min-w-0 space-y-6 lg:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarCheckIcon className="size-4 text-brand-teal" /> Todos libres
            </CardTitle>
            <CardDescription>
              Huecos de al menos {DURACIONES.find((d) => d.min === duracion)?.texto} en que están libres las {r.personas.length} personas.
              Tocá uno para elegir la hora y mandar la invitación. Horario de Argentina.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {r.ventanas.length === 0 ? (
              <Vacio>No hay ningún hueco en común en esos días. Probá con una reunión más corta, más días o menos personas.</Vacio>
            ) : (
              <ul className="space-y-4">
                {agruparPorDia(r.ventanas).map(([dia, lista]) => (
                  <li key={dia}>
                    <h3 className="mb-2 text-sm font-semibold">{nombreDia(dia)}</h3>
                    <div className="flex flex-wrap gap-2">{lista.map((v) => proponer(v, todos))}</div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {r.casi.length > 0 && r.ventanas.length < 6 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UsersIcon className="size-4 text-amber-600" /> Si falta una persona
              </CardTitle>
              <CardDescription>Huecos en que están todos menos una persona. La invitación va sin ella.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-4">
                {agruparPorDia(r.casi.slice(0, 30)).map(([dia, lista]) => (
                  <li key={dia}>
                    <h3 className="mb-2 text-sm font-semibold">{nombreDia(dia)}</h3>
                    <div className="flex flex-wrap items-center gap-2">
                      {lista.map((v) => (
                        <span key={v.desde + v.faltaId} className="flex items-center gap-1.5">
                          {proponer(v, todos.filter((id) => id !== v.faltaId))}
                          <span className="text-xs text-muted-foreground">sin {nombre(v.faltaId).split(" ")[0]}</span>
                        </span>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>

      <aside className="min-w-0">
        <Card>
          <CardHeader>
            <CardTitle>Con qué se calculó</CardTitle>
            <CardDescription>Si alguien no conectó su calendario, se lo toma como libre dentro de su horario.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-4">
              {r.personas.map((p) => (
                <li key={p.id} className="text-sm">
                  <Link href={`/personas/${p.id}`} className="font-medium hover:underline">
                    {p.nombre}
                  </Link>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <ClockIcon className="size-3 shrink-0" />
                    {textoHorario(p.horario)}
                    {p.horarioPorDefecto && " (no lo cargó)"}
                  </p>
                  {p.calendarios > 0 ? (
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-brand-teal-dark">
                      <CheckIcon className="size-3 shrink-0" />
                      {p.calendarios === 1 ? "1 calendario conectado" : `${p.calendarios} calendarios conectados`}
                    </p>
                  ) : (
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                      <AlertTriangleIcon className="size-3 shrink-0" /> Sin calendario conectado
                    </p>
                  )}
                  {p.errores.map((e) => (
                    <p key={e.etiqueta} className="mt-0.5 flex items-start gap-1.5 text-xs text-red-700 dark:text-red-300">
                      <AlertTriangleIcon className="mt-0.5 size-3 shrink-0" /> No se pudo leer “{e.etiqueta}”: {e.motivo}
                    </p>
                  ))}
                  {p.diasAusente > 0 && (
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-violet-700 dark:text-violet-300">
                      <CalendarOffIcon className="size-3 shrink-0" /> Ausente {p.diasAusente} {p.diasAusente === 1 ? "día" : "días"} en este período
                    </p>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-muted-foreground">Horarios en hora de Argentina ({ZONA_HORARIA.split("/").pop()?.replace("_", " ")}).</p>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}
