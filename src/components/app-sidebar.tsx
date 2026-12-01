"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import {
  AlertTriangleIcon,
  Building2Icon,
  CalendarDaysIcon,
  CalendarSearchIcon,
  ChevronsUpDownIcon,
  IdCardIcon,
  KeyRoundIcon,
  LogOutIcon,
  SmileIcon,
  FolderKanbanIcon,
  HomeIcon,
  ListChecksIcon,
  UsersIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cambiarUsuarioDemo } from "@/app/acciones";
import { cerrarSesion } from "@/app/acciones-sesion";
import { DialogoPerfil } from "@/components/perfil";
import { claseFondoAvatar } from "@/components/comunes";
import { iniciales } from "@/lib/formato";
import { ROL_LABEL, esBiorg, type Cliente, type Persona } from "@/lib/types";

const NAV = [
  { href: "/", label: "Inicio", icon: HomeIcon },
  { href: "/mis-tareas", label: "Mis tareas", icon: ListChecksIcon },
  { href: "/calendario", label: "Calendario", icon: CalendarDaysIcon },
  { href: "/buscar-horario", label: "Buscar horario", icon: CalendarSearchIcon },
  { href: "/proyectos", label: "Proyectos", icon: FolderKanbanIcon },
  { href: "/issues", label: "Issues", icon: AlertTriangleIcon },
  { href: "/clientes", label: "Clientes", icon: Building2Icon },
];

export function AppSidebar({
  usuario,
  personas,
  clientes,
  demo,
}: {
  usuario: Persona;
  personas: Persona[];
  clientes: Cliente[];
  /** En modo demo se puede cambiar de usuario; con Supabase se muestra el menú de la cuenta. */
  demo: boolean;
}) {
  const pathname = usePathname();
  const nav = esBiorg(usuario) ? [...NAV, { href: "/equipo", label: "Equipo BIORG", icon: UsersIcon }] : NAV;
  const activo = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <Sidebar collapsible="icon">
      <Marca />

      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            {nav.map((item) => (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton asChild isActive={activo(item.href)} tooltip={item.label}>
                  <Link href={item.href}>
                    <item.icon />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>

        {clientes.length > 0 && (
          <SidebarGroup className="group-data-[collapsible=icon]:hidden">
            <SidebarGroupLabel className="text-sidebar-foreground/60">
              {clientes.length === 1 ? "Mi organización" : "Clientes"}
            </SidebarGroupLabel>
            <SidebarMenu>
              {clientes.map((c) => (
                <SidebarMenuItem key={c.id}>
                  <SidebarMenuButton asChild size="sm" isActive={pathname === `/clientes/${c.id}`}>
                    <Link href={`/clientes/${c.id}`}>
                      <span className="size-1.5 rounded-full bg-brand-teal" />
                      <span>{c.nombre}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter>
        {demo ? <SelectorUsuarioDemo usuario={usuario} personas={personas} /> : <MenuCuenta usuario={usuario} />}
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function Marca() {
  return (
    <SidebarHeader className="px-3 py-4">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white p-1.5">
            <Image src="/brand/biorg-simbolo.png" alt="" width={448} height={283} className="h-auto w-full" priority />
          </span>
          <span className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <span className="text-base font-bold tracking-wide text-white">BIORG</span>
            <span className="text-xs text-sidebar-foreground/70">Seguimiento de proyectos</span>
          </span>
        </Link>
      </SidebarHeader>
  );
}

export function SidebarCargando() {
  return (
    <Sidebar collapsible="icon">
      <Marca />
      <SidebarContent />
    </Sidebar>
  );
}

/** Avatar del menú: el emoji y color elegidos, o las iniciales sobre el verde de la marca. */
function AvatarUsuario({ usuario }: { usuario: Persona }) {
  return (
    <Avatar className="size-8 rounded-lg">
      <AvatarFallback
        className={
          usuario.emoji || usuario.color
            ? `rounded-lg text-base ${claseFondoAvatar(usuario.color)}`
            : "rounded-lg bg-brand-teal text-xs font-semibold text-white"
        }
      >
        {usuario.emoji ?? iniciales(usuario.nombre)}
      </AvatarFallback>
    </Avatar>
  );
}

function MenuCuenta({ usuario }: { usuario: Persona }) {
  const [perfil, setPerfil] = useState(false);
  return (
    <SidebarMenu>
      <DialogoPerfil key={`${usuario.emoji}-${usuario.color}`} usuario={usuario} abierto={perfil} onAbiertoChange={setPerfil} />
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent">
              <AvatarUsuario usuario={usuario} />
              <span className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium text-white">{usuario.nombre}</span>
                <span className="truncate text-xs text-sidebar-foreground/70">{ROL_LABEL[usuario.rol]}</span>
              </span>
              <ChevronsUpDownIcon className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-64">
            <DropdownMenuLabel className="font-normal">
              <span className="block text-sm font-medium">{usuario.nombre}</span>
              <span className="block truncate text-xs text-muted-foreground">{usuario.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href={`/personas/${usuario.id}`}>
                <IdCardIcon /> Mi ficha
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setPerfil(true)}>
              <SmileIcon /> Cambiar avatar
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/nueva-contrasena">
                <KeyRoundIcon /> Cambiar contraseña
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => cerrarSesion()}>
              <LogOutIcon /> Cerrar sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/** Solo para la demo: permite ver la app como cada persona y comprobar los permisos. */
function SelectorUsuarioDemo({ usuario, personas }: { usuario: Persona; personas: Persona[] }) {
  const [pendiente, start] = useTransition();
  const [perfil, setPerfil] = useState(false);
  const biorg = personas.filter((p) => p.clienteId === null);
  const deClientes = personas.filter((p) => p.clienteId !== null);

  return (
    <SidebarMenu>
      <DialogoPerfil key={`${usuario.id}-${usuario.emoji}-${usuario.color}`} usuario={usuario} abierto={perfil} onAbiertoChange={setPerfil} />
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent" disabled={pendiente}>
              <AvatarUsuario usuario={usuario} />
              <span className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium text-white">{usuario.nombre}</span>
                <span className="truncate text-xs text-sidebar-foreground/70">{ROL_LABEL[usuario.rol]}</span>
              </span>
              <ChevronsUpDownIcon className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="max-h-[70vh] w-72 overflow-y-auto">
            <DropdownMenuItem asChild>
              <Link href={`/personas/${usuario.id}`}>
                <IdCardIcon /> Mi ficha
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setPerfil(true)}>
              <SmileIcon /> Cambiar avatar
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
              Demo: ver la app como…
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {[
              { titulo: "Equipo BIORG", lista: biorg },
              { titulo: "Personas de clientes", lista: deClientes },
            ].map((g) => (
              <DropdownMenuGroup key={g.titulo}>
                <DropdownMenuLabel className="text-xs">{g.titulo}</DropdownMenuLabel>
                {g.lista.map((p) => (
                  <DropdownMenuItem
                    key={p.id}
                    onSelect={() => start(() => cambiarUsuarioDemo(p.id))}
                    className={p.id === usuario.id ? "bg-accent" : undefined}
                  >
                    <span className="flex flex-col">
                      <span>{p.nombre}</span>
                      <span className="text-xs text-muted-foreground">
                        {ROL_LABEL[p.rol]}
                        {p.puesto ? ` · ${p.puesto}` : ""}
                      </span>
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
