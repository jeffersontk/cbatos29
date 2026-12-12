"use client";
import TrackedForm from "@/components/common/TrackedForm";
import type { FormEvent } from "react";

import StatusBadge from "@/components/dashboard/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CommunityMember, ProfileChange } from "@/lib/community/types";

import { MemberPortalFeedback, type PortalFeedback } from "./MemberPortalFeedback";

const changeStatus = {
  pending: { label: "Alteração pendente", tone: "warning" },
  approved: { label: "Alteração aprovada", tone: "success" },
  rejected: { label: "Alteração recusada", tone: "neutral" },
} as const;

const googleLinkFeedback = {
  linked: { message: "Conta Google conectada. Você já pode usá-la para entrar no portal.", error: false },
  failed: { message: "Não foi possível conectar a conta Google. Confira o e-mail da conta e tente novamente.", error: true },
  config: { message: "A conexão com o Google está indisponível no momento.", error: true },
} satisfies Record<string, PortalFeedback>;

export type GoogleLinkResult = keyof typeof googleLinkFeedback;

export default function MemberProfileCard({
  profile, emailChange, googleLinkResult, googleConfigured = false, googleLinked = false, busy, saving, feedback, save,
}: {
  googleConfigured?: boolean;
  googleLinked?: boolean;
  profile: CommunityMember;
  emailChange?: ProfileChange;
  googleLinkResult?: GoogleLinkResult;
  busy: boolean;
  saving: boolean;
  feedback?: PortalFeedback;
  save: (profile: Partial<CommunityMember>) => Promise<boolean>;
}) {
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const saved = await save({
      name: String(data.get("name") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim(),
      neighborhood: String(data.get("neighborhood") ?? "").trim(),
      birthday: String(data.get("birthday") ?? "").trim(),
      ...(email && { email }),
    });

    if (saved) { form.reset(); form.dispatchEvent(new Event("draft-saved")); }
  }

  return (
    <Card className="border-border/70">
      <CardHeader>
        <CardTitle className="text-xl">Meu perfil</CardTitle>
        <CardDescription>Atualize seus dados de contato e a data do seu aniversário.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="break-all text-sm text-muted-foreground">E-mail de acesso · {profile.email}</p>
        <section aria-labelledby="profile-google-heading" className="space-y-3 rounded-xl border border-border/70 p-4">
          <h4 id="profile-google-heading" className="font-semibold">Acesso com Google</h4>
          <p className="text-sm text-muted-foreground">Use uma conta Google com o mesmo e-mail de acesso do portal.</p>
          {googleLinked ? <p role="status" className="text-sm">Conta Google conectada.</p> : !googleConfigured ? <p className="text-sm text-muted-foreground">O acesso com Google está indisponível no momento. Continue usando seu e-mail e senha.</p> : <Button asChild variant="outline">
            <a href="/auth/google?mode=link&next=/portal/conta">Conectar conta Google</a>
          </Button>}
          <MemberPortalFeedback feedback={googleLinkResult ? googleLinkFeedback[googleLinkResult] : undefined} />
        </section>
        <TrackedForm key={JSON.stringify([profile.name, profile.email, profile.phone, profile.neighborhood, profile.birthday])} onSubmit={handleSubmit}>
          <fieldset disabled={busy} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="profile-name">Nome completo</Label>
              <Input id="profile-name" name="name" defaultValue={profile.name} autoComplete="name" required />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="profile-phone">Telefone</Label>
                <Input id="profile-phone" name="phone" type="tel" defaultValue={profile.phone} autoComplete="tel" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-neighborhood">Bairro</Label>
                <Input id="profile-neighborhood" name="neighborhood" defaultValue={profile.neighborhood} autoComplete="address-level2" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-birthday">Aniversário</Label>
              <Input id="profile-birthday" name="birthday" defaultValue={profile.birthday} placeholder="Ex. 12 de abril ou 12/04/1990" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-email">Novo e-mail de acesso</Label>
              <Input id="profile-email" name="email" type="email" autoComplete="email" aria-describedby="profile-email-help" />
              <p id="profile-email-help" className="text-sm text-muted-foreground">
                Preencha apenas se quiser solicitar uma alteração. Use o e-mail atual até a aprovação.
              </p>
            </div>
            {emailChange && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 p-3 text-sm">
                <p className="break-all">{emailChange.email}</p>
                <StatusBadge {...changeStatus[emailChange.status]} />
              </div>
            )}
            <Button type="submit" disabled={busy}>{saving ? "Salvando…" : "Salvar perfil"}</Button>
          </fieldset>
        </TrackedForm>
        <MemberPortalFeedback feedback={feedback} />
      </CardContent>
    </Card>
  );
}
