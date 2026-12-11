"use client";

import Link from "next/link";
import { useRef, useState } from "react";


import NavigationClient from "@/components/NavigationClient";

import { Button } from "@/components/ui/button";
import { type AppSession } from "@/lib/auth/session";
import type { CommunityFamily, CommunityMember, CommunitySnapshot } from "@/lib/community/types";

import MemberPrivacyCard from "./MemberPrivacyCard";
import MemberCellCard from "./MemberCellCard";
import MemberFamilyCard from "./MemberFamilyCard";
import MemberProfileCard, { type GoogleLinkResult } from "./MemberProfileCard";
import { type PortalFeedback } from "./MemberPortalFeedback";
import MemberOverview from "./MemberOverview";
import type { ActivitySnapshot } from "@/lib/activities/types";
import type { CommerceSnapshot } from "@/lib/commerce/types";
import OnboardingDialog from "./OnboardingDialog";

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
  googleConfigured,
  googleLinked,
  activityData,
  view = "home",
}: {
  snapshot: CommunitySnapshot;
  session: AppSession;
  googleLinkResult?: GoogleLinkResult;
  googleConfigured?:boolean;
  googleLinked?:boolean;
  activityData?: ActivitySnapshot;
  commerceData?: CommerceSnapshot;
  view?: "home" | "profile" | "cells";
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
    <div className="glass-app-background min-h-screen">
      <OnboardingDialog onCompleted={() => { void updateCommunity("refresh"); }} />
      <NavigationClient position="sticky" session={profile.approved ? {...session,roles:profile.roles} : {...session,roles:["member_common"],canManageBroadcast:false,canManageMinistries:false}} />
      <main className="mx-auto min-w-0 max-w-7xl space-y-6 px-4 py-5 sm:py-8">
        {view === "profile" ? <>
        <h1 className="text-2xl font-semibold">Meu perfil e família</h1>
        <div className="grid min-w-0 items-start gap-6 lg:grid-cols-2">
            <MemberProfileCard
              profile={profile}
              emailChange={latestEmailChange}
              googleLinkResult={googleLinkResult}
              googleConfigured={googleConfigured}
              googleLinked={googleLinked}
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
        <Link href="/member/participacao" className="inline-flex min-h-11 items-center text-primary underline">Ministérios e participação</Link>
        {activityData && <MemberPrivacyCard initialData={activityData} birthday={profile.birthday} />}
        <div id="minha-celula" className="scroll-mt-6"><MemberCellCard
            participants={community.cellParticipants}
            canManageOwnCells={community.canManageOwnCells}
            currentCell={currentCell}
            cells={cells}
            requests={requests}
            approved={profile.approved}
            requestedSeats={1 + linkedFamilyCount}
            busy={busy}
            sending={busySection === "cell"}
            feedback={feedback.cell}
            requestCell={(cellId) => updateCommunity("cell", { action: "cell.request", payload: { cellId } })}
          /></div>
        </> : view === "cells" ? <>
          <h1 className="text-2xl font-semibold">Células</h1>
          <MemberCellCard currentCell={currentCell} cells={cells} requests={requests} participants={community.cellParticipants} canManageOwnCells={community.canManageOwnCells} approved={profile.approved} requestedSeats={1 + linkedFamilyCount} busy={busy} sending={busySection === "cell"} feedback={feedback.cell} requestCell={(cellId) => updateCommunity("cell", { action: "cell.request", payload: { cellId } })} />
        </> : <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h1 className="break-words text-2xl font-semibold sm:text-3xl">Olá, {profile.name.split(" ")[0]}</h1><p className="mt-1 text-sm text-muted-foreground">Acompanhe suas escalas, eventos e estudos.</p></div>
            <Button asChild variant="outline"><Link href="/member/perfil">Meu perfil e família</Link></Button>
          </div>
        <button type="button" className="text-sm text-primary underline" onClick={()=>window.dispatchEvent(new Event("atos29:onboarding-open"))}>Concluir ou revisar meu primeiro acesso</button>
        <nav aria-label="Acessos do portal" className="grid gap-3 sm:grid-cols-3">
          <Button asChild variant="outline"><Link href="/member/celulas">Células</Link></Button>
          <Button asChild variant="outline"><Link href="/member/eventos">Eventos e calendário</Link></Button>
          <Button asChild variant="outline"><Link href="/member/ebd">EBD</Link></Button>
        </nav>
        {activityData && <MemberOverview data={activityData} />}

        </>}
      </main>
    </div>
  );
}
