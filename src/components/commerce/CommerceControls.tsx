"use client";
import { useRef, useState } from "react";
import type { CommerceAction, CommerceResponse, CommerceSnapshot } from "@/lib/commerce/types";
export { ActivityFeedback as CommerceFeedback, ActivityField as CommerceField, ActivityInput as CommerceInput, ActivitySelect as CommerceSelect } from "@/components/activities/ActivityControls";
export { formatMoney, priceToCents } from "@/lib/commerce/money";

export function useCommerceData(initialData: CommerceSnapshot, view?: "member" | "public") {
  const [data, setData] = useState(initialData);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; message: string } | null>(null);
  const pending = useRef(false);
  async function request(action?: CommerceAction, payload?: object): Promise<CommerceResponse | null> {
    if (pending.current || (action && view === "public")) return null;
    pending.current = true; setBusy(true); setFeedback(null);
    const url = view === "public" ? "/api/commerce/public" : "/api/commerce" + (view === "member" ? "?view=member" : "");
    try {
      const response = await fetch(url, action ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, payload }) } : { cache: "no-store" });
      const result = await response.json() as Partial<CommerceResponse> & { error?: string };
      if (!response.ok || !result.data) throw new Error(result.error || result.message || "Não foi possível concluir.");
      setData(result.data); const message = result.message || "Dados atualizados.";
      setFeedback({ error: false, message }); return { data: result.data, message };
    } catch (error) {
      setFeedback({ error: true, message: error instanceof TypeError || error instanceof SyntaxError ? "Não foi possível comunicar com o servidor. Tente novamente." : error instanceof Error ? error.message : "Operação não concluída." });
      return null;
    } finally { pending.current = false; setBusy(false); }
  }
  return { data, busy, feedback, run: (action: CommerceAction, payload: object) => request(action, payload), refresh: () => request(), showError: (message: string) => setFeedback({ error: true, message }), clearFeedback: () => setFeedback(null) };
}
