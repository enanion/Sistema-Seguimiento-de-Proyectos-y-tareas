import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NoEncontrado() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-2xl font-bold text-brand-navy">No encontramos lo que buscás</h1>
      <p className="mt-2 text-muted-foreground">Puede que no exista o que no tengas permiso para verlo.</p>
      <Button asChild className="mt-6">
        <Link href="/">Volver al inicio</Link>
      </Button>
    </div>
  );
}
