"use client";

import { useRef, useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export type MobileMenuItem = { href: string; label: string; badge?: string; exact?: boolean };

export default function MobileMenu({ items, title, description, children, groups = [], className = "lg:hidden" }: {
  items: MobileMenuItem[];
  groups?: {label:string;items:MobileMenuItem[]}[];
  title: string;
  description: string;
  children?: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const firstLink = useRef<HTMLAnchorElement>(null);
  return <Sheet open={open} onOpenChange={setOpen}>
    <SheetTrigger asChild><Button variant="outline" className={`shrink-0 ${className}`} aria-label={`Abrir menu: ${title}`}><Menu aria-hidden="true" />Menu</Button></SheetTrigger>
    <SheetContent side="left" onOpenAutoFocus={event=>{event.preventDefault();firstLink.current?.focus();}} className="flex h-dvh w-[min(90vw,22rem)] flex-col overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-w-sm">
      <SheetHeader className="pr-12 text-left"><SheetTitle>{title}</SheetTitle><SheetDescription>{description}</SheetDescription></SheetHeader>
      <nav aria-label={title} className="mt-4 space-y-1">
        {items.map((item,index) => <SheetClose key={item.href} asChild><NavLink ref={index===0?firstLink:undefined} href={item.href} exact={item.exact ?? true}
          className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          activeClassName="border-primary/20 bg-primary/10 text-primary">
          <span>{item.label}</span>{item.badge && <span className="rounded-full bg-muted px-2 py-1 text-xs">{item.badge}</span>}
        </NavLink></SheetClose>)}
        {groups.map(group=><section key={group.label} className="space-y-1 border-t pt-3"><h3 className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{group.label}</h3>{group.items.map(item=><SheetClose key={item.href} asChild><NavLink href={item.href} exact className="flex min-h-12 items-center rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground" activeClassName="bg-primary/10 text-primary">{item.label}</NavLink></SheetClose>)}</section>)}
      </nav>
      {children && <div className="mt-auto space-y-3 border-t pt-4 text-sm">{children}</div>}
    </SheetContent>
  </Sheet>;
}
