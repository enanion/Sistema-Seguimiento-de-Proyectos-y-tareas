import Image from "next/image";

/** Marco común de las pantallas de inicio de sesión y contraseña. */
export function PantallaAcceso({ titulo, bajada, children }: { titulo: string; bajada?: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/50 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Image src="/brand/biorg-logo.png" alt="BIORG" width={590} height={455} className="h-20 w-auto" priority />
        </div>
        <div className="rounded-xl bg-card p-6 shadow-sm ring-1 ring-foreground/10">
          <h1 className="text-xl font-bold text-brand-navy dark:text-foreground">{titulo}</h1>
          {bajada && <p className="mt-1 text-sm text-muted-foreground">{bajada}</p>}
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">Seguimiento de proyectos · BIORG</p>
      </div>
    </main>
  );
}
