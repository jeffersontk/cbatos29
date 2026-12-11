"use client";
import Link from "next/link";
import PasswordInput from "./PasswordInput";
import { sanitizeRedirectPath } from "@/lib/auth/session";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { forgotPasswordAction, resetPasswordAction, type AuthFormState } from "@/app/auth/actions";
import SubmitButton from "./SubmitButton";
import { Card, CardHeader, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function PasswordRecoveryClient({ reset = false }: { reset?: boolean }) {
  const params = useSearchParams();
  const next = sanitizeRedirectPath(params.get("next"), "/member");
  const destination = (path: string) => `${path}?next=${encodeURIComponent(next)}`;
  const [state, action] = useActionState(reset ? resetPasswordAction : forgotPasswordAction, { status: "idle" } as AuthFormState);
  const token = params.get("token") ?? "";
  return <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4"><Card className="w-full max-w-md">
    <CardHeader><h1 className="text-2xl font-semibold">{reset ? "Definir senha" : "Recuperar ou ativar acesso"}</h1><CardDescription>{reset ? "Escolha uma senha com pelo menos 10 caracteres." : "Informe o e-mail cadastrado na igreja para receber o link de acesso."}</CardDescription></CardHeader>
    <CardContent className="space-y-5">
      {reset && !token ? <p role="alert">Link incompleto. Solicite um novo link.</p> : state.status !== "success" && <form action={action} className="space-y-4"><input type="hidden" name="next" value={next} />
        {reset ? <>
          <input type="hidden" name="token" value={token} />
          <div className="space-y-2"><Label htmlFor="new-password">Nova senha</Label><PasswordInput id="new-password" type="password" name="password" autoComplete="new-password" minLength={10} maxLength={128} required /></div>
          <div className="space-y-2"><Label htmlFor="confirm-password">Confirmar senha</Label><PasswordInput id="confirm-password" type="password" name="passwordConfirmation" autoComplete="new-password" minLength={10} maxLength={128} required /></div>
        </> : <div className="space-y-2"><Label htmlFor="recovery-email">E-mail</Label><Input id="recovery-email" name="email" type="email" defaultValue={params.get("email") ?? ""} autoComplete="email" maxLength={254} required /></div>}
        <SubmitButton idleLabel={reset ? "Salvar senha" : "Enviar link"} pendingLabel="Aguarde..." className="w-full" />
      </form>}
      {state.message && <p role={state.status === "error" ? "alert" : "status"} className={state.status === "error" ? "rounded-xl bg-destructive/10 p-3 text-sm text-destructive" : "rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900"}>{state.message}</p>}
      <Link href={destination("/login")} className="block text-sm text-primary underline">Voltar ao login</Link>
      {reset && <Link href={destination("/auth/forgot-password")} className="block text-sm text-primary underline">Solicitar novo link</Link>}
    </CardContent>
  </Card></main>;
}
