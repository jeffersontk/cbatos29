"use client";

import { useRef, useState, type ComponentProps, type ReactNode } from "react";
import { CheckCircle2, CircleAlert, LoaderCircle } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import type { CommunityAction, CommunitySnapshot } from "@/lib/community/types";
import { cn } from "@/lib/utils";

export type ImportReport = {
  importedCount: number;
  skippedCount: number;
  issues: { line: number; message: string }[];
};

type CommunityResponse = {
  data: CommunitySnapshot;
  message?: string;
  report?: ImportReport;
};

export function useCommunityManagement(initialData: CommunitySnapshot) {
  const [data, setData] = useState(initialData);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; message: string } | null>(null);
  const inFlight = useRef(false);

  async function run(action?: CommunityAction, payload?: object) {
    if (inFlight.current) return null;
    inFlight.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/community", action ? {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload }),
      } : { cache: "no-store" });
      const result = await response.json() as Partial<CommunityResponse> & { error?: string };
      if (!response.ok || !result.data) {
        throw new Error(result.error || result.message || "A operação não foi concluída.");
      }
      setData(result.data);
      if (result.message) setFeedback({ type: "success", message: result.message });
      return result as CommunityResponse;
    } catch (error) {
      const message = error instanceof TypeError || error instanceof SyntaxError
        ? "Não foi possível comunicar com o servidor. Tente novamente."
        : error instanceof Error ? error.message : "A operação não foi concluída.";
      setFeedback({ type: "error", message });
      return null;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return {
    data,
    busy,
    feedback,
    run,
    refresh: () => run(),
    clearFeedback: () => setFeedback(null),
    showError: (message: string) => setFeedback({ type: "error", message }),
  };
}

export type CommunityManagement = ReturnType<typeof useCommunityManagement>;

export function ManagementFeedback({ busy, feedback }: Pick<CommunityManagement, "busy" | "feedback">) {
  if (busy) {
    return (
      <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Processando…
      </div>
    );
  }
  if (!feedback) return null;
  return (
    <Alert variant={feedback.type === "error" ? "destructive" : "default"} role={feedback.type === "error" ? "alert" : "status"}>
      {feedback.type === "error" ? <CircleAlert className="size-4" /> : <CheckCircle2 className="size-4 text-primary" />}
      <AlertDescription>{feedback.message}</AlertDescription>
    </Alert>
  );
}

export function ManagementField({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block min-w-0 space-y-1.5 text-sm font-medium", className)}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function ManagementInput({ label, ...props }: ComponentProps<typeof Input> & { label: string }) {
  return <ManagementField label={label}><Input {...props} /></ManagementField>;
}

export function ManagementSelect({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn("h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-base md:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50", className)}
      {...props}
    />
  );
}

export function textValue(data: FormData, field: string) {
  return String(data.get(field) ?? "").trim();
}

export function formatManagementDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}
