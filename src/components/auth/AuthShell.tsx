import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, LogOut } from "lucide-react";
import churchPhoto from "@/assets/hero-worship.jpg";
import { Button } from "@/components/ui/button";
import type { AppSession } from "@/lib/auth/session";
import type { LoginAppearance } from "@/lib/landing/types";
import { landingDefaults } from "@/lib/landing/defaults";
import { landingPhoto } from "@/lib/landing/photos";

type AuthShellProps = { currentSession: AppSession | null; children: ReactNode; glass?:boolean;loginAppearance?:LoginAppearance };

export default function AuthShell({currentSession,children,glass=false,loginAppearance=landingDefaults}:AuthShellProps) {
  return <div className={`${glass?"auth-glass relative isolate":"bg-muted/30"} flex min-h-screen items-center px-4 py-5 sm:px-6 sm:py-10`}>
    {glass&&<><Image src={landingPhoto(loginAppearance.loginBackgroundPreset,loginAppearance.loginBackgroundId)} alt="" fill priority unoptimized={!!loginAppearance.loginBackgroundId} sizes="100vw" className="-z-20 object-cover"/><div className="auth-glass-overlay absolute inset-0 -z-10" aria-hidden="true"/></>}
    <div className="mx-auto w-full max-w-6xl">
      <Link href="/" className={`mb-5 flex min-h-11 items-center gap-2 text-sm font-medium lg:hidden ${glass?"text-white":"text-primary"}`}><ArrowLeft className="size-4" aria-hidden="true"/>CB Atos 29 · Voltar ao site</Link>
      <div className="flex items-center justify-center lg:grid-cols-2 lg:gap-8">
     {/*    <aside aria-label="Comunidade CB Atos 29" className={`relative hidden min-h-[38rem] overflow-hidden rounded-[28px] bg-slate-900 shadow-medium lg:block ${glass?"glass-photo-frame":""}`}>
          <Image src={glass?landingPhoto(loginAppearance.loginPanelPreset,loginAppearance.loginPanelId):churchPhoto} alt={glass?loginAppearance.loginPanelAlt:"Comunidade reunida em um culto"} fill priority unoptimized={glass&&!!loginAppearance.loginPanelId} sizes="(min-width: 1024px) 50vw, 1px" className="object-cover object-center"/>
          <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/10" aria-hidden="true"/>
          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-5">
            <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-black/25 px-3 py-2 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><ArrowLeft className="size-4" aria-hidden="true"/>Voltar ao site</Link>
            {currentSession&&<form method="post" action="/logout"><Button type="submit" variant="outline" size="sm" className="border-white/30 bg-black/25 text-white backdrop-blur-sm hover:bg-black/40 hover:text-white"><LogOut aria-hidden="true"/>Sair</Button></form>}
          </div>
        </aside> */}
        <section className="mx-auto flex min-w-0 max-w-96 items-center lg:max-w-none">{children}</section>
      </div>
    </div>
  </div>;
}
