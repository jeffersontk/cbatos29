"use client";

import { ActivityFeedback, useActivityData } from "@/components/activities/ActivityControls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ActivitySnapshot } from "@/lib/activities/types";

export default function MemberPrivacyCard({initialData, birthday}: {initialData: ActivitySnapshot; birthday: string}) {
  const manager = useActivityData(initialData, "member");
  return <Card>
    <CardHeader><CardTitle>Privacidade e preferências</CardTitle><CardDescription>Escolha o que deseja compartilhar com os membros.</CardDescription></CardHeader>
    <CardContent className="space-y-3">
      <ActivityFeedback busy={manager.busy} feedback={manager.feedback} />
      <label className="flex items-start gap-3 text-sm"><input className="mt-1" type="checkbox" checked={manager.data.birthdayVisible} disabled={manager.busy || (!manager.data.birthdayVisible && !/^\d{4}-\d{2}-\d{2}$/.test(birthday))} onChange={event => void manager.run("calendar.birthday", {visible: event.target.checked})} />Mostrar meu aniversário na agenda dos membros</label>
      <p className="text-xs text-muted-foreground">Apenas dia e mês, sem idade e sem publicação na agenda pública. Para participar, informe seu aniversário no perfil no formato AAAA-MM-DD.</p>
    </CardContent>
  </Card>;
}
