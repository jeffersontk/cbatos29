"use client";

import { ActivityFeedback, useActivityData } from "@/components/activities/ActivityControls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { birthdayMonthDay } from "@/lib/activities/birthday";
import type { ActivitySnapshot } from "@/lib/activities/types";

export default function MemberPrivacyCard({initialData, birthday}: {initialData: ActivitySnapshot; birthday: string}) {
  const manager = useActivityData(initialData, "member");
  return <Card>
    <CardHeader><CardTitle>Privacidade e preferências</CardTitle><CardDescription>Escolha o que deseja compartilhar com os membros.</CardDescription></CardHeader>
    <CardContent className="space-y-3">
      <ActivityFeedback busy={manager.busy} feedback={manager.feedback} />
      <label className="flex min-h-11 items-center gap-3 text-sm"><input className="h-5 w-5 shrink-0" type="checkbox" checked={manager.data.birthdayVisible} disabled={manager.busy || (!manager.data.birthdayVisible && !birthdayMonthDay(birthday))} onChange={event => void manager.run("calendar.birthday", {visible: event.target.checked})} />Mostrar meu aniversário na agenda dos membros</label>
      <p className="text-xs text-muted-foreground">Apenas dia e mês, sem idade e sem publicação na agenda pública. Seu aniversário aparece apenas na data correspondente.</p>
      {!birthdayMonthDay(birthday) && <p className="text-sm text-muted-foreground">Para ativar, <a className="underline text-primary" href="#profile-birthday">preencha e salve seu aniversário no perfil</a>. Use, por exemplo, 12 de abril ou 12/04/1990.</p>}
    </CardContent>
  </Card>;
}
