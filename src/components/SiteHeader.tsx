"use client";

import Link from "next/link";
import { Church, ChevronDown } from "lucide-react";
import MobileMenu, { type MobileMenuItem } from "@/components/MobileMenu";
import { Button } from "@/components/ui/button";

import {DropdownMenu,DropdownMenuTrigger,DropdownMenuContent,DropdownMenuItem} from "@/components/ui/dropdown-menu";

export type HeaderLink = {href: string; label: string};
export default function SiteHeader({links, mobileLinks = links, groups = [], action, logout = false, branding, position = "fixed", menuTitle = "Navegação"}: {
  groups?: {label:string;items:HeaderLink[]}[];
  links: HeaderLink[]; mobileLinks?: MobileMenuItem[]; action?: HeaderLink; logout?: boolean;
  branding?: {name: string; subtitle: string}; position?: "fixed" | "sticky"; menuTitle?: string;
}) {
  const buttonStyle = "border-white/30 bg-transparent text-white hover:bg-white hover:text-black";
  return <header className={`glass-site-nav ${position === "fixed" ? "fixed inset-x-0" : "sticky"} top-0 z-50 border-b border-white/10 bg-[#09090b]/95 text-white backdrop-blur-md`}>
    <div className="container mx-auto px-4">
      <div className="flex h-16 items-center justify-between gap-4 sm:h-20">
        <Link href="/" className="group flex min-w-0 shrink-0 items-center gap-3">
          <div className="rounded-2xl bg-primary p-2.5 transition-transform group-hover:scale-105"><Church className="h-6 w-6 text-primary-foreground" aria-hidden="true" /></div>
          <div className="flex min-w-0 flex-col"><span className="max-w-[10rem] truncate text-lg font-bold sm:max-w-[13rem] sm:text-xl">{branding?.name ?? "CB Atos 29"}</span><span className="max-w-[10rem] truncate text-xs text-white/60 sm:max-w-[13rem]">{branding?.subtitle ?? "Comunidade Batista"}</span></div>
        </Link>
        <nav aria-label="Navegação principal" className="hidden items-center gap-5 xl:flex">
          {links.map(link => <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center text-sm font-medium text-white/80 transition-colors hover:text-white">{link.label}</Link>)}
          {groups.map(group=><DropdownMenu key={group.label}><DropdownMenuTrigger asChild><Button variant="ghost" className="min-h-11 px-2 text-white/85 hover:bg-white/10 hover:text-white">{group.label}<ChevronDown className="size-4" aria-hidden="true"/></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="max-h-[70dvh] min-w-60 overflow-y-auto">{group.items.map(item=><DropdownMenuItem key={item.href} asChild><Link href={item.href} className="min-h-11">{item.label}</Link></DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>)}
          {action && <Button asChild variant="outline" size="sm" className={buttonStyle}><Link href={action.href}>{action.label}</Link></Button>}
          {logout && <form method="post" action="/logout"><Button type="submit" size="sm" variant="outline" className={buttonStyle}>Sair</Button></form>}
        </nav>
        <MobileMenu title={menuTitle} description="Escolha a área que deseja acessar." className={`${buttonStyle} xl:hidden`} groups={groups} items={[...mobileLinks, ...(action ? [action] : [])]}>
          {logout && <form method="post" action="/logout"><Button type="submit" variant="outline" className="w-full">Sair da conta</Button></form>}
        </MobileMenu>
      </div>
    </div>
  </header>;
}
