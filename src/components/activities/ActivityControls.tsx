"use client";

import { useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { ActivityAction, ActivityResponse, ActivitySnapshot } from "@/lib/activities/types";
export { formatActivityDate, isoFromLocal, localFromIso } from "@/lib/activities/dates";

export type ActivityFeedbackValue = { error: boolean; message: string } | null;
export type ActivityRange = { from?: string; to?: string };

export function useActivityData(initialData: ActivitySnapshot, view?: "member" | "public", initialRange: ActivityRange = {}) {
  const [data, setData] = useState(initialData);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<ActivityFeedbackValue>(null);
  const pending = useRef(false);
  const range = useRef<ActivityRange>(initialRange);
  async function request(action?: ActivityAction, payload?: object, nextRange?: ActivityRange): Promise<ActivityResponse | null> {
    if (action && view === "public") return null;
    if (pending.current) return null;
    pending.current = true;
    setBusy(true);
    setFeedback(null);
    if (nextRange) range.current = nextRange;
    const params = new URLSearchParams();
    if (view === "member") params.set("view", view);
    if (range.current.from) params.set("from", range.current.from);
    if (range.current.to) params.set("to", range.current.to);
    try {
      const response = await fetch((view === "public" ? "/api/activities/public?" : "/api/activities?") + params, action ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, payload }) } : { cache: "no-store" });
      const result = await response.json() as Partial<ActivityResponse> & { error?: string };
      if (!response.ok || !result.data) throw new Error(result.error || result.message || "Não foi possível concluir a operação.");
      setData(result.data);
      const message = result.message || "Dados atualizados.";
      setFeedback({ error: false, message });
      return { data: result.data, message };
    } catch (error) {
      setFeedback({ error: true, message: error instanceof TypeError || error instanceof SyntaxError ? "Não foi possível comunicar com o servidor. Tente novamente." : error instanceof Error ? error.message : "Operação não concluída." });
      return null;
    } finally { setBusy(false); pending.current = false; }
  }
  return {
    data, busy, feedback,
    run: (action: ActivityAction, payload: object) => request(action, payload),
    refresh: (nextRange?: ActivityRange) => request(undefined, undefined, nextRange),
    showError: (message: string) => setFeedback({ error: true, message }),
    clearFeedback: () => setFeedback(null),
  };
}

export type ActivityManager = ReturnType<typeof useActivityData>;

export function ActivityFeedback({ busy, feedback }: { busy?: boolean; feedback: ActivityFeedbackValue }) {
  return busy ? <p role="status" className="text-sm text-muted-foreground">Processando…</p> : feedback ? <p role={feedback.error ? "alert" : "status"} className={cn("rounded-xl border px-4 py-3 text-sm", feedback.error ? "border-destructive/30 bg-destructive/5 text-destructive" : "border-emerald-200 bg-emerald-50 text-emerald-900")}>{feedback.message}</p> : null;
}
export function ActivityField({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return <label className={cn("block min-w-0 space-y-1.5 text-sm font-medium", className)}><span>{label}</span>{children}</label>;
}
export function ActivityInput({ label, ...props }: ComponentProps<typeof Input> & { label: string }) {
  return <ActivityField label={label}><Input {...props} /></ActivityField>;
}
export function ActivitySelect({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn("h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-base md:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50", className)} {...props} />;
}
