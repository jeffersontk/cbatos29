"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Church, LogOut, RefreshCw, Users } from "lucide-react";

import KpiCard from "@/components/dashboard/KpiCard";
import MobileMenu from "@/components/MobileMenu";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { Button } from "@/components/ui/button";
import { hasDashboardAccess, type AppSession } from "@/lib/auth/session";
import type { CommunityFamily, CommunityMember, CommunitySnapshot } from "@/lib/community/types";

import MemberCellCard from "./MemberCellCard";
import MemberFamilyCard from "./MemberFamilyCard";
import MemberProfileCard, { type GoogleLinkResult } from "./MemberProfileCard";
import { MemberPortalFeedback, type PortalFeedback } from "./MemberPortalFeedback";
import MemberActivitiesClient from "./MemberActivitiesClient";
import type { ActivitySnapshot } from "@/lib/activities/types";
import type { CommerceSnapshot } from "@/lib/commerce/types";
import MemberCommerceClient from "./MemberCommerceClient";

type PortalMutation =
  | { action: "profile.save"; payload: { profile: Partial<CommunityMember> } }
  | { action: "family.save"; payload: { family: Partial<CommunityFamily> } }
  | { action: "family.delete"; payload: { id: string } }
  | { action: "cell.request"; payload: { cellId: string } };

type PortalSection = "profile" | "family" | "cell" | "refresh";

type CommunityResponse = {
  data?: CommunitySnapshot;
  message?: string;
  error?: string;
};

export default function MemberDashboardClient({
  snapshot,
  session,
  googleLinkResult,
  activityData,
  commerceData,
}: {
  snapshot: CommunitySnapshot;
  session: AppSession;
  googleLinkResult?: GoogleLinkResult;
  activityData?: ActivitySnapshot;
  commerceData?: CommerceSnapshot;
}) {
  const [community, setCommunity] = useState(snapshot);
  const [busySection, setBusySection] = useState<PortalSection | null>(null);
  const [feedback, setFeedback] = useState<Partial<Record<PortalSection, PortalFeedback>>>({});
  const requestInFlight = useRef(false);
  const profile = community.members.find((member) => member.id === session.memberId);

  async function updateCommunity(section: PortalSection, mutation?: PortalMutation) {
    if (requestInFlight.current) return false;
    requestInFlight.current = true;
    setBusySection(section);
    setFeedback((current) => ({ ...current, [section]: undefined }));

    try {
      const response = await fetch("/api/community?view=member", mutation ? {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mutation),
      } : { cache: "no-store" });
      const result = await response.json().catch(() => null) as CommunityResponse | null;

      if (!response.ok || !result?.data) {
        throw new Error(result?.error || result?.message || "Não foi possível concluir a operação. Tente novamente.");
      }

      setCommunity(result.data);
      setFeedback((current) => ({
        ...current,
        [section]: { message: result.message || (mutation ? "Dados salvos." : "Dados atualizados."), error: false },
      }));
      return true;
    } catch (error) {
      const message = error instanceof TypeError
        ? "Não foi possível conectar ao portal. Tente novamente."
        : error instanceof Error ? error.message : "Ocorreu um erro. Tente novamente.";
      setFeedback((current) => ({ ...current, [section]: { message, error: true } }));
      return false;
    } finally {
      requestInFlight.current = false;
      setBusySection(null);
    }
  }

  if (!profile || profile.archived) {
    return (
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-8">
        <h1 className="text-2xl font-semibold">Cadastro indisponível</h1>
        <Button asChild><Link href="/login?next=/member">Entrar no portal</Link></Button>
      </main>
    );
  }

  const family = community.family.filter((person) => person.memberId === profile.id);
  const cells = community.cells.filter((cell) => !cell.archived);
  const currentCell = cells.find((cell) => cell.id === profile.cellId);
  const requests = community.requests.filter((request) => request.memberId === profile.id);
  const profileChanges = community.profileChanges.filter((change) => change.memberId === profile.id);
  const latestEmailChange = profileChanges.find((change) => change.status === "pending") ?? profileChanges[0];
  const linkedFamilyCount = family.filter((person) => person.linkedToCell).length;
  const busy = busySection !== null;

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b border-border/80 bg-background/95">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="rounded-2xl bg-primary p-3 text-primary-foreground shadow-soft">
              <Church className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-primary sm:uppercase sm:tracking-[0.15em]">Portal do membro</p>
          </div>

          <MobileMenu title="Meu portal" description="Seus dados, atividades e pedidos." className="xl:hidden" items={[
            {href:"/member",label:"Início do portal"},
            ...(profile.approved && hasDashboardAccess({...session,roles:profile.roles}) ? [{href:"/dashboard",label:"Gestão da igreja"}] : []),
            {href:"/calendar",label:"Calendário"},{href:"/loja",label:"Loja"},{href:"/empreendedores",label:"Empreendedores"},{href:"/",label:"Voltar ao site"},
          ]}><form method="post" action="/logout"><Button type="submit" variant="outline" className="w-full">Sair da conta</Button></form></MobileMenu>
          <nav aria-label="Navegação do portal" className="hidden flex-wrap items-center gap-2 xl:flex">
            {profile.approved && hasDashboardAccess({ ...session, roles: profile.roles }) && (
              <Button asChild variant="outline" size="sm"><Link href="/dashboard">Gestão</Link></Button>
            )}
            <Button asChild variant="outline" size="sm"><Link href="/calendar">Calendário</Link></Button>
            <Button asChild variant="outline" size="sm"><Link href="/loja">Loja</Link></Button>
            <Button asChild variant="outline" size="sm"><Link href="/empreendedores">Empreendedores</Link></Button>
            <Button asChild variant="outline" size="sm"><Link href="/">Voltar ao site</Link></Button>
            <form method="post" action="/logout">
            <Button type="submit" size="sm">
              <LogOut className="h-4 w-4" aria-hidden="true" />Sair
            </Button>
            </form>
          </nav>
        </div>
      </header>

      <main className="mx-auto min-w-0 max-w-7xl space-y-6 px-4 py-5 sm:py-8">
        <section className="rounded-2xl bg-primary px-4 py-6 text-primary-foreground shadow-soft sm:rounded-[28px] sm:px-6 sm:py-8">
          <div className="grid items-center gap-6 md:grid-cols-[1.5fr_1fr]">
            <div className="space-y-4">
              <h1 className="break-words text-3xl font-semibold tracking-tight sm:text-4xl">Olá, {profile.name}</h1>
              <div className="flex flex-wrap gap-2">
                {profile.approved && <StatusBadge label="Cadastro ativo" tone="success" />}
                <StatusBadge label={profile.churchMember?"Membro da igreja verificado":"Vínculo com a igreja não verificado"} tone={profile.churchMember?"success":"neutral"}/>
                <StatusBadge label={currentCell?.name ?? "Sem vínculo com célula"} tone="info" />
              </div>
            </div>

            <div className="min-w-0 rounded-3xl border border-white/20 bg-white/10 p-5">
              <h2 className="text-sm uppercase tracking-[0.18em] text-primary-foreground/80">E-mail de acesso</h2>
              <p className="mt-2 break-all text-xl font-semibold">{profile.email}</p>
              <p className="mt-2 text-sm text-primary-foreground/85">{profile.neighborhood || "Bairro a informar"}</p>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void updateCommunity("refresh")}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {busySection === "refresh" ? "Atualizando…" : "Atualizar dados"}
          </Button>
          <MemberPortalFeedback feedback={feedback.refresh} />
        </div>

        <section aria-label="Resumo do membro" className="grid gap-4 md:grid-cols-2">
          <KpiCard title="Familiares cadastrados" value={String(family.length)} helper={`${linkedFamilyCount} com vínculo à célula.`} icon={Users} />
          <KpiCard title="Solicitações de célula pendentes" value={String(requests.filter((request) => request.status === "pending").length)} helper="Aguardando resposta da liderança." icon={Church} />
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="grid gap-6">
            <MemberProfileCard
              profile={profile}
              emailChange={latestEmailChange}
              googleLinkResult={googleLinkResult}
              busy={busy}
              saving={busySection === "profile"}
              feedback={feedback.profile}
              save={(draft) => updateCommunity("profile", { action: "profile.save", payload: { profile: draft } })}
            />
            <MemberFamilyCard
              family={family}
              memberId={profile.id}
              cellName={currentCell?.name}
              busy={busy}
              saving={busySection === "family"}
              feedback={feedback.family}
              save={(draft) => updateCommunity("family", { action: "family.save", payload: { family: draft } })}
              remove={(id) => updateCommunity("family", { action: "family.delete", payload: { id } })}
            />
          </div>
          <MemberCellCard
            currentCell={currentCell}
            cells={cells}
            requests={requests}
            approved={profile.approved}
            requestedSeats={1 + linkedFamilyCount}
            busy={busy}
            sending={busySection === "cell"}
            feedback={feedback.cell}
            requestCell={(cellId) => updateCommunity("cell", { action: "cell.request", payload: { cellId } })}
          />
        </div>
        {activityData && <MemberActivitiesClient initialData={activityData} birthday={profile.birthday} initialNow={activityData.generatedAt} />}
        {commerceData && <MemberCommerceClient initialData={commerceData} />}
      </main>
    </div>
  );
}
