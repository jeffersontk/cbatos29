"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Church } from "lucide-react";
import MobileMenu from "@/components/MobileMenu";

import { Button } from "@/components/ui/button";

const sectionLinks = [
  { name: "Home", hash: "#home" },
  { name: "Eventos", hash: "#eventos" },
  { name: "Assistir online", hash: "/assistir" },
  { name: "Sobre", hash: "/sobre" },
  { name: "Doação", hash: "#doacao" },
];

function resolveHash(pathname: string, hash: string) {
  if(hash.startsWith("/")) return hash;
  return pathname === "/" ? hash : `/${hash}`;
}

export default function Navigation({minimal=false,branding,showDonation=true}:{minimal?:boolean;branding?:{name:string;subtitle:string};showDonation?:boolean}) {
  const pathname = usePathname() ?? "/";
  const links=sectionLinks.filter(link=>showDonation||link.hash!=="#doacao");

  return (
    <nav aria-label="Navegação principal" className={minimal?"glass-site-nav fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#09090b]/95 text-white backdrop-blur-md":"fixed inset-x-0 top-0 z-50 border-b border-border bg-background/95 shadow-soft backdrop-blur-sm"}>
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between sm:h-20">
          <Link href="/" className="group flex items-center gap-3">
            <div className="rounded-2xl bg-primary p-2.5 transition-transform group-hover:scale-105">
              <Church className="h-6 w-6 text-primary-foreground" />
            </div>
            <div className="flex flex-col">
              <span className={`max-w-[10rem] truncate text-lg font-bold sm:max-w-[13rem] sm:text-xl ${minimal?"text-white":"text-foreground"}`}>{branding?.name??"CB Atos 29"}</span>
              <span className={`max-w-[10rem] truncate text-xs sm:max-w-[13rem] ${minimal?"text-white/60":"text-muted-foreground"}`}>{branding?.subtitle??"Comunidade Batista"}</span>
            </div>
          </Link>

          <div className="hidden items-center gap-5 xl:flex">
            {links.map((link) => (
              <Link
                key={link.name}
                href={resolveHash(pathname, link.hash)}
                className={minimal?"inline-flex min-h-11 items-center text-sm font-medium text-white/80 transition-colors hover:text-white":"text-sm font-medium text-foreground transition-colors hover:text-primary"}
              >
                {link.name}
              </Link>
            ))}

            {!minimal&&<><Link href="/calendar" className="text-sm font-medium text-foreground transition-colors hover:text-primary">
              Agenda
            </Link>
            <Link href="/loja" className="text-sm font-medium text-foreground transition-colors hover:text-primary">Loja</Link>
            <Link href="/empreendedores" className="text-sm font-medium text-foreground transition-colors hover:text-primary">Empreendedores</Link></>}

            <Button asChild variant={pathname === "/login" ? "default" : "outline"} size="sm" className={minimal?"border-white/30 bg-transparent text-white hover:bg-white hover:text-black":""}>
              <Link href="/login">Entrar</Link>
            </Button>
          </div>

          <MobileMenu title="Navegação" description="Conheça a igreja e acesse sua conta." className={minimal?"border-white/30 bg-transparent text-white hover:bg-white hover:text-black xl:hidden":"xl:hidden"} items={[
            ...links.map(link=>({href:resolveHash(pathname,link.hash),label:link.name})),
            ...(!minimal?[{href:"/calendar",label:"Agenda"},{href:"/loja",label:"Loja"},{href:"/empreendedores",label:"Empreendedores"}]:[]),{href:"/login",label:"Entrar"},
          ]}/>
        </div>
      </div>
    </nav>
  );
}
