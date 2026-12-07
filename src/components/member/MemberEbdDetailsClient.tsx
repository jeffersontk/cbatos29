"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ActivityFeedback, useActivityData } from "@/components/activities/ActivityControls";
import type { ActivitySnapshot } from "@/lib/activities/types";
import MemberClass from "./MemberEbdClass";

export default function MemberEbdDetailsClient({initialData, classId}: {initialData: ActivitySnapshot; classId: string}) {
  const manager = useActivityData(initialData, "member");
  const [now, setNow] = useState(initialData.generatedAt ?? 0);
  useEffect(() => {const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer);}, []);
  const item = manager.data.classes.find(item => item.id === classId);
  return <main className="mx-auto min-w-0 max-w-4xl space-y-5 px-4 py-6 sm:py-10">
    <Button asChild variant="outline"><Link href="/member#member-ebd">Voltar à EBD</Link></Button>
    <h1 className="break-words text-2xl font-semibold">Detalhes da turma</h1>
    <ActivityFeedback busy={manager.busy} feedback={manager.feedback} />
    {item ? <MemberClass item={item} manager={manager} now={now} details /> : <p>Esta turma não está mais disponível para você.</p>}
  </main>;
}
