import { Button } from "@/components/ui/button";

const errors: Record<string, string> = {
  config: "O acesso com Google ainda não foi configurado pela administração. Você pode usar e-mail e senha.",
  link: "Já existe um cadastro com esse e-mail. Entre com sua senha ou ative seu acesso por e-mail e depois conecte o Google no seu perfil.",
  failed: "Não foi possível entrar com Google. Tente novamente ou use e-mail e senha.",
  cancelled: "O acesso com Google foi cancelado. Você pode tentar novamente quando quiser.",
};

export default function GoogleAccessButton({ configured, next = "/member", error }: { configured: boolean; next?: string; error?: string | null }) {
  return <div className="space-y-3">
    {configured ? <Button asChild variant="outline" className="w-full"><a href={`/auth/google?next=${encodeURIComponent(next)}`}>Continuar com Google</a></Button>
      : <><Button type="button" disabled variant="outline" className="w-full" aria-describedby="google-unavailable">Continuar com Google</Button><p id="google-unavailable" className="text-center text-xs text-muted-foreground">Acesso com Google em configuração. Use e-mail e senha para continuar.</p></>}
    {error && errors[error] && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{errors[error]}</p>}
    <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />ou use seu e-mail<span className="h-px flex-1 bg-border" /></div>
  </div>;
}
