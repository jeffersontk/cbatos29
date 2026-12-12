import { redirect } from "next/navigation";
import { Briefcase, Calendar, Church, GraduationCap, Home, LayoutDashboard, PanelsTopLeft, ShoppingBag, Sparkles, Users, Wallet } from "lucide-react";

import { NavLink } from "@/components/NavLink";
import NavigationClient from "@/components/NavigationClient";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthSession } from "@/lib/auth/server";
import { canAccessDashboardPath, hasDashboardAccess } from "@/lib/auth/session";

const navItems = [
  { href: "/dashboard", label: "Visão geral", icon: LayoutDashboard, exact: true },
  { href: "/portal/administracao/site", label: "Personalizar site", icon: PanelsTopLeft, exact: true },
  { href: "/portal/administracao/transmissao", label: "Transmissão", icon: PanelsTopLeft, exact: true },
  { href: "/portal/membros", label: "Membros", icon: Users, exact: true },
  { href: "/portal/ebd/gestao", label: "EBD", icon: GraduationCap, exact: true },
  { href: "/portal/eventos/gestao", label: "Eventos", icon: Sparkles, exact: true },
  { href: "/portal/celulas/gestao", label: "Células", icon: Home, exact: true },
  { href: "/portal/agenda/gestao", label: "Calendário", icon: Calendar, exact: true },
  { href: "/portal/loja/gestao", label: "Loja", icon: ShoppingBag, exact: true },
  { href: "/portal/empreendedores/gestao", label: "Empreendedores", icon: Briefcase, exact: true },
  { href: "/portal/ministerios/gestao", label: "Ministérios", icon: Church, exact: true },
  { href: "/portal/administracao/financeiro", label: "Financeiro", icon: Wallet, exact: true },
];

export default async function DashboardShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await getAuthSession();
  if (!session) redirect("/login?next=/dashboard");
  if (!hasDashboardAccess(session)) redirect("/portal");
  const visibleNavItems = navItems.filter((item) => canAccessDashboardPath(session, item.href));


  return (
    <div className="glass-app-background min-h-screen">
      <a href="#dashboard-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-background focus:p-3 focus:ring-2 focus:ring-primary">Pular para o conteúdo</a>
      <NavigationClient position="sticky" session={session}/>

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
