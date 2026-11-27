import { Suspense } from "react";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { AppSidebar, SidebarCargando } from "@/components/app-sidebar";
import { getClientesVisibles, getPersonas, getUsuarioActual, modoDemo } from "@/lib/datos";

async function SidebarConDatos() {
  const [usuario, clientes] = await Promise.all([getUsuarioActual(), getClientesVisibles()]);
  return <AppSidebar usuario={usuario} personas={modoDemo() ? getPersonas() : []} clientes={clientes} demo={modoDemo()} />;
}

function PaginaCargando() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-9 w-72" />
      <div className="grid gap-4 pt-4 md:grid-cols-3">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <SidebarProvider>
      <Suspense fallback={<SidebarCargando />}>
        <SidebarConDatos />
      </Suspense>
      <SidebarInset className="bg-muted/40">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-1 h-5" />
          <span className="text-sm text-muted-foreground">Seguimiento de proyectos</span>
        </header>
        <div className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-8">
          <Suspense fallback={<PaginaCargando />}>{children}</Suspense>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
