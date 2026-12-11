"use client";
import Link from "next/link";
import PasswordInput from "./PasswordInput";
import { sanitizeRedirectPath } from "@/lib/auth/session";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { loginAction, type AuthFormState } from "@/app/auth/actions";
import AuthShell from "./AuthShell";
import SubmitButton from "./SubmitButton";
import GoogleAccessButton from "./GoogleAccessButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AppSession } from "@/lib/auth/session";
import type { LoginAppearance } from "@/lib/landing/types";
import { ArrowLeft } from "lucide-react";

export default function LoginPageClient({ currentSession, googleConfigured = false,appearance }: { currentSession: AppSession | null; googleConfigured?: boolean;appearance?:LoginAppearance }) {
  const params = useSearchParams();
  const next = sanitizeRedirectPath(params.get("next"), "/member");
  const destination = (path: string) => `${path}?next=${encodeURIComponent(next)}`;
  const [state, action] = useActionState(loginAction, { status: "idle" } as AuthFormState);
  return <AuthShell currentSession={currentSession} glass loginAppearance={appearance}>
    <Card className="glass-auth-card w-full border-border/70 shadow-medium">
      <CardHeader className="px-5 pb-5 pt-6 sm:px-8 sm:pt-8">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Entrar</h1>
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-xl  px-3 py-2 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><ArrowLeft className="size-4" aria-hidden="true"/>Voltar ao site</Link>
        </div>
        <CardDescription>Use seu e-mail e sua senha de acesso.</CardDescription></CardHeader>
      <CardContent className="space-y-6 px-5 pb-6 sm:px-8 sm:pb-8">
        <GoogleAccessButton configured={googleConfigured} next={next} error={params.get("googleError")} />
        <form action={action} className="space-y-4">
          <input type="hidden" name="next" value={next} />
          <div className="space-y-2"><Label htmlFor="email">E-mail</Label><Input id="email" name="email" type="email" autoComplete="email" maxLength={254} required /></div>
          <div className="space-y-2"><Label htmlFor="password">Senha</Label><PasswordInput id="password" name="password" type="password" autoComplete="current-password" maxLength={128} required /></div>
          {state.message && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{state.message}</p>}
          <SubmitButton idleLabel="Entrar" pendingLabel="Entrando..." className="w-full" />
        </form>
        <Link href={destination("/auth/forgot-password")} className="block text-sm font-medium text-primary underline">Esqueci a senha / ativar acesso</Link>
        <div className="rounded-2xl border p-4"><p className="mb-3 text-sm text-muted-foreground">Ainda não tem cadastro na igreja?</p><Button asChild variant="outline" className="w-full"><Link href={destination("/signup")}>Criar cadastro</Link></Button></div>
        {currentSession && <Button asChild className="w-full" variant="secondary"><Link href="/member">Acessar meu portal</Link></Button>}
      </CardContent>
    </Card>
  </AuthShell>;
}
