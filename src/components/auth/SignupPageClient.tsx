"use client";
import Link from "next/link";
import PasswordInput from "./PasswordInput";
import { sanitizeRedirectPath } from "@/lib/auth/session";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { requestMemberAccessAction, type AuthFormState } from "@/app/auth/actions";
import AuthShell from "./AuthShell";
import SubmitButton from "./SubmitButton";
import GoogleAccessButton from "./GoogleAccessButton";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AppSession } from "@/lib/auth/session";

export default function SignupPageClient({ currentSession, googleConfigured = false }: { currentSession: AppSession | null; googleConfigured?: boolean }) {
  const params = useSearchParams();
  const next = sanitizeRedirectPath(params.get("next"), "/member");
  const destination = (path: string) => `${path}?next=${encodeURIComponent(next)}`;
  const [state, action] = useActionState(requestMemberAccessAction, { status: "idle" } as AuthFormState);
  return <AuthShell currentSession={currentSession}>
    <Card className="w-full border-border/70 shadow-medium">
      <CardHeader><h1 className="text-3xl font-semibold tracking-tight">Criar cadastro</h1><CardDescription>Já foi cadastrado pela igreja? <Link className="text-primary underline" href={destination("/auth/forgot-password")}>Ative seu acesso por e-mail.</Link></CardDescription></CardHeader>
      <CardContent className="space-y-5"><GoogleAccessButton configured={googleConfigured} next={next} error={params.get("googleError")} /><form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <div className="space-y-2"><Label htmlFor="signup-name">Nome completo</Label><Input id="signup-name" name="name" autoComplete="name" maxLength={150} required /></div>
        <div className="space-y-2"><Label htmlFor="signup-email">E-mail</Label><Input id="signup-email" name="email" type="email" autoComplete="email" maxLength={254} required /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="signup-phone">Telefone</Label><Input id="signup-phone" name="phone" type="tel" autoComplete="tel" maxLength={30} required /></div>
          <div className="space-y-2"><Label htmlFor="signup-neighborhood">Bairro</Label><Input id="signup-neighborhood" name="neighborhood" maxLength={100} required /></div>
        </div>
        <div className="space-y-2"><Label htmlFor="signup-password">Senha</Label><PasswordInput id="signup-password" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required /><p className="text-xs text-muted-foreground">De 10 a 128 caracteres.</p></div>
        <div className="space-y-2"><Label htmlFor="signup-confirm">Confirmar senha</Label><PasswordInput id="signup-confirm" name="passwordConfirmation" type="password" autoComplete="new-password" minLength={10} maxLength={128} required /></div>
        {state.message && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{state.message}</p>}
        <SubmitButton idleLabel="Criar meu cadastro" pendingLabel="Enviando..." className="w-full" />
        <Link href={destination("/login")} className="block text-center text-sm text-primary underline">Já tenho acesso</Link>
      </form></CardContent>
    </Card>
  </AuthShell>;
}
