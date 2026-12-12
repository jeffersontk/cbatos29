"use client";

import Link from "next/link";
import { useRef, useState } from "react";


import PortalResponsibilities from "@/components/portal/PortalResponsibilities";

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


import type {FamilyLinkAction,FamilyLinkPayload} from "@/lib/community/family-links";

type PortalMutation =
  | {action:FamilyLinkAction;payload:FamilyLinkPayload}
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
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Cadastro indisponível</h1>
        <Button asChild><Link href="/login?next=/portal">Entrar no portal</Link></Button>
      </div>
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
    <div className="min-w-0 space-y-6">
      <div className="min-w-0 space-y-6">
        {view === "profile" ? <>
        <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">Meu perfil e família</h1><Button type="button" variant="outline" onClick={()=>window.dispatchEvent(new Event("atos29:onboarding-open"))}>Minha participação na igreja</Button></div>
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
              links={community.familyLinks}
              refresh={()=>{void updateCommunity("family");}}
              runLink={(action,payload)=>updateCommunity("family",{action,payload})}
              memberId={profile.id}
              cellName={currentCell?.name}
              busy={busy}
              saving={busySection === "family"}
              feedback={feedback.family}
              save={(draft) => updateCommunity("family", { action: "family.save", payload: { family: draft } })}
              remove={(id) => updateCommunity("family", { action: "family.delete", payload: { id } })}
            />
        </div>
        <Link href="/portal/ministerios" className="inline-flex min-h-11 items-center text-primary underline">Ministérios e participação</Link>
        {activityData && <MemberPrivacyCard initialData={activityData} birthday={profile.birthday} />}
        </> : view === "cells" ? <>
          <h1 className="text-2xl font-semibold">Células</h1>
          <MemberCellCard currentCell={currentCell} cells={cells} requests={requests} participants={community.cellParticipants} approved={profile.approved} requestedSeats={1 + linkedFamilyCount} busy={busy} sending={busySection === "cell"} feedback={feedback.cell} requestCell={(cellId) => updateCommunity("cell", { action: "cell.request", payload: { cellId } })} />
        </> : <>
          <header className="space-y-2"><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Olá, {profile.name.split(" ")[0]}</h1><p className="max-w-xl text-sm leading-relaxed text-muted-foreground">Aqui você acompanha sua participação e os próximos encontros da comunidade.</p></header>
          {community.familyLinks?.some(link=>link.relativeId===profile.id&&link.status==='pending')&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4"><p className="text-sm font-medium">Você recebeu uma solicitação de vínculo familiar.</p><Button asChild variant="outline"><Link href="/portal/conta#minha-familia">Revisar solicitações</Link></Button></div>}
          {activityData && <MemberOverview data={activityData} cellName={currentCell?.name} cellSchedule={currentCell?.schedule}/>}
          <PortalResponsibilities session={session}/>

        </>}
      </div>
    </div>
  );
}
