import Link from "next/link";
import { redirect } from "next/navigation";
import { Briefcase, Calendar, Church, GraduationCap, Home, LayoutDashboard, PanelsTopLeft, ShoppingBag, Sparkles, UserRound, Users, Wallet } from "lucide-react";

import { NavLink } from "@/components/NavLink";
import MobileMenu from "@/components/MobileMenu";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthSession } from "@/lib/auth/server";
import { canAccessDashboardPath, getRoleLabels, hasDashboardAccess } from "@/lib/auth/session";

const navItems = [
  { href: "/dashboard", label: "Visão geral", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/landing", label: "Personalizar site", icon: PanelsTopLeft, exact: true },
  { href: "/dashboard/members", label: "Membros", icon: Users, exact: true },
  { href: "/dashboard/ebd", label: "EBD", icon: GraduationCap, exact: true },
  { href: "/dashboard/events", label: "Eventos", icon: Sparkles, exact: true },
  { href: "/dashboard/cells", label: "Células", icon: Home, exact: true },
  { href: "/dashboard/calendar", label: "Calendário", icon: Calendar, exact: true },
  { href: "/dashboard/store", label: "Loja", icon: ShoppingBag, exact: true },
  { href: "/dashboard/entrepreneurs", label: "Empreendedores", icon: Briefcase, exact: true },
  { href: "/dashboard/ministries", label: "Ministérios", icon: Church, exact: true },
  { href: "/dashboard/finance", label: "Financeiro", icon: Wallet, exact: true },
];

export default async function DashboardShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/dashboard");
  if (!hasDashboardAccess(session)) redirect("/member");
  const visibleNavItems = navItems.filter((item) => canAccessDashboardPath(session, item.href));
  const roleLabels = session ? getRoleLabels(session.roles) : [];

  return (
    <div className="min-h-screen bg-muted/30">
      <a href="#dashboard-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-background focus:p-3 focus:ring-2 focus:ring-primary">Pular para o conteúdo</a>
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="shrink-0 rounded-xl bg-primary p-2.5 text-primary-foreground">
              <Church className="h-5 w-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-primary sm:tracking-[0.15em]">CB ATOS 29</p>
              <p className="text-xs text-muted-foreground lg:hidden">Gestão da igreja</p>
              <p className="hidden truncate text-sm text-muted-foreground lg:block">{session.email}</p>
              <div className="hidden flex-wrap gap-2 lg:flex">
                {roleLabels.map((label) => (
                  <StatusBadge key={label} label={label} tone="info" />
                ))}
              </div>
            </div>
          </div>

          <MobileMenu title="Módulos da gestão" description="Escolha a área que deseja acessar." items={[
            ...visibleNavItems.map(({href,label,exact})=>({href,label,exact,badge:href.endsWith("/finance")?"Em breve":undefined})),
            {href:"/member",label:"Meu portal"},{href:"/",label:"Voltar ao site"},
          ]}><p className="break-all text-muted-foreground">{session.email}</p><div className="flex flex-wrap gap-2">{roleLabels.map(label=><StatusBadge key={label} label={label} tone="info"/>)}</div><form method="post" action="/logout"><Button type="submit" variant="outline" className="w-full">Sair da conta</Button></form></MobileMenu>
          <div className="hidden flex-wrap items-center justify-end gap-2 lg:flex">
            <Button asChild variant="outline" size="sm"><Link href="/member">Meu portal</Link></Button>
            <form method="post" action="/logout">
            <Button type="submit" variant="outline" size="sm">
                <UserRound className="mr-2 h-4 w-4" />
                Sair
            </Button>
            </form>
            <Button asChild size="sm">
              <Link href="/">Voltar ao site</Link>
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl items-start gap-6 px-4 py-5 sm:px-6 sm:py-8 lg:grid-cols-[232px_minmax(0,1fr)] xl:gap-8">
        <aside className="sticky top-28 hidden max-h-[calc(100dvh-8rem)] overflow-y-auto lg:block">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Gestão da igreja</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 px-3"><nav aria-label="Módulos da gestão">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.href}
                    href={item.href}
                    exact={item.exact}
                    className="flex items-center justify-between rounded-xl border border-transparent px-3 py-3 text-sm text-muted-foreground transition hover:border-border hover:bg-background hover:text-foreground"
                    activeClassName="border-primary/30 bg-primary/10 text-primary"
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.label === "Financeiro" ? <StatusBadge label="Em breve" tone="neutral" /> : null}
                  </NavLink>
                );
              })}
            </nav></CardContent>
          </Card>

        </aside>

        <main id="dashboard-content" tabIndex={-1} className="min-w-0 space-y-6 scroll-mt-24 outline-none">{children}</main>
      </div>
    </div>
  );
}
