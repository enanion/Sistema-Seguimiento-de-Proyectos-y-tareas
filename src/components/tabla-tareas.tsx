"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { AgGridReact } from "ag-grid-react";
import {
  AllCommunityModule,
  ModuleRegistry,
  themeQuartz,
  type CellValueChangedEvent,
  type ColDef,
  type ICellRendererParams,
} from "ag-grid-community";
import { AG_GRID_LOCALE_ES } from "@ag-grid-community/locale";
import { DownloadIcon, SearchIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EstadoTareaBadge } from "@/components/comunes";
import { cambiarEstadoTarea } from "@/app/acciones";
import { fecha } from "@/lib/formato";
import { ESTADO_TAREA_LABEL, type EstadoTarea } from "@/lib/types";
import type { TareaConContexto } from "@/lib/datos";

ModuleRegistry.registerModules([AllCommunityModule]);

const tema = themeQuartz.withParams({
  accentColor: "#12a594",
  fontFamily: "inherit",
  headerBackgroundColor: "#f0f5fa",
  headerTextColor: "#00244d",
  headerFontWeight: 600,
  borderRadius: 8,
  wrapperBorderRadius: 12,
  rowHoverColor: "#eef6f5",
  selectedRowBackgroundColor: "#e3f4f2",
});

const ESTADOS = Object.keys(ESTADO_TAREA_LABEL) as EstadoTarea[];

export function TablaTareas({
  tareas,
  usuarioId,
  puedeEditarTodo,
  nombreArchivo = "tareas",
}: {
  tareas: TareaConContexto[];
  usuarioId: string;
  /** Si es falso, solo se puede cambiar el estado de las tareas propias. */
  puedeEditarTodo: boolean;
  nombreArchivo?: string;
}) {
  const grid = useRef<AgGridReact<TareaConContexto>>(null);
  const [busqueda, setBusqueda] = useState("");
  const [, start] = useTransition();

  const columnas = useMemo<ColDef<TareaConContexto>[]>(
    () => [
      { field: "titulo", headerName: "Tarea", flex: 2, minWidth: 220 },
      {
        field: "estado",
        headerName: "Estado",
        width: 140,
        editable: (p) => puedeEditarTodo || p.data?.responsableId === usuarioId,
        cellEditor: "agSelectCellEditor",
        cellEditorParams: { values: ESTADOS },
        valueFormatter: (p) => ESTADO_TAREA_LABEL[p.value as EstadoTarea],
        filterValueGetter: (p) => (p.data ? ESTADO_TAREA_LABEL[p.data.estado] : ""),
        cellRenderer: (p: ICellRendererParams<TareaConContexto>) =>
          p.data ? <EstadoTareaBadge estado={p.data.estado} fechaLimite={p.data.fechaLimite} /> : null,
        headerTooltip: "Doble clic en la celda para cambiar el estado",
      },
      {
        field: "fechaLimite",
        headerName: "Fecha límite",
        width: 140,
        sort: "asc",
        valueFormatter: (p) => (p.value ? fecha(p.value) : ""),
      },
      { field: "responsable", headerName: "Responsable", width: 170 },
      { field: "origen", headerName: "Objetivo / origen", flex: 1.5, minWidth: 220 },
      {
        field: "proyecto",
        headerName: "Proyecto",
        flex: 1,
        minWidth: 180,
        cellRenderer: (p: ICellRendererParams<TareaConContexto>) =>
          p.data ? (
            <Link href={`/proyectos/${p.data.proyectoId}`} className="text-brand-teal-dark hover:underline">
              {p.data.proyecto}
            </Link>
          ) : null,
      },
      { field: "cliente", headerName: "Cliente", width: 190 },
    ],
    [puedeEditarTodo, usuarioId],
  );

  function alCambiar(e: CellValueChangedEvent<TareaConContexto>) {
    if (e.colDef.field !== "estado" || !e.data) return;
    const tarea = e.data;
    const anterior = e.oldValue as EstadoTarea;
    start(async () => {
      const r = await cambiarEstadoTarea(tarea.id, tarea.estado);
      if (r.error) {
        e.node.setDataValue("estado", anterior);
        toast.error(r.error);
      } else {
        toast.success(`"${tarea.titulo}" → ${ESTADO_TAREA_LABEL[tarea.estado]}`);
        e.api.refreshCells({ rowNodes: [e.node], force: true });
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-80">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar en la tabla…"
            className="bg-background pl-8"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <Button
          variant="outline"
          onClick={() =>
            grid.current?.api.exportDataAsCsv({
              fileName: `${nombreArchivo}.csv`,
              processCellCallback: (p) =>
                p.column.getColId() === "estado" ? ESTADO_TAREA_LABEL[p.value as EstadoTarea] : p.value,
            })
          }
        >
          <DownloadIcon />
          Exportar a Excel (CSV)
        </Button>
      </div>

      <div className="h-[560px]">
        <AgGridReact<TareaConContexto>
          ref={grid}
          theme={tema}
          rowData={tareas}
          getRowId={(p) => p.data.id}
          columnDefs={columnas}
          defaultColDef={{ sortable: true, filter: true, resizable: true }}
          quickFilterText={busqueda}
          localeText={AG_GRID_LOCALE_ES}
          singleClickEdit
          stopEditingWhenCellsLoseFocus
          onCellValueChanged={alCambiar}
          overlayNoRowsTemplate="No hay tareas para mostrar"
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Hacé clic en el estado de una tarea para cambiarlo. Podés filtrar y ordenar desde el encabezado de cada columna.
      </p>
    </div>
  );
}
