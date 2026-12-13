import type { ReactNode } from "react";
import Image from "next/image";
import BrandLogo from "@/components/BrandLogo";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { AppSession } from "@/lib/auth/session";
import type { LoginAppearance } from "@/lib/landing/types";
import { landingDefaults } from "@/lib/landing/defaults";
import { landingPhoto } from "@/lib/landing/photos";

type AuthShellProps = { currentSession: AppSession | null; children: ReactNode; glass?:boolean;loginAppearance?:LoginAppearance };

export default function AuthShell({children,glass=false,loginAppearance=landingDefaults}:AuthShellProps) {
  return <div className={`${glass?"auth-glass relative isolate":"bg-muted/30"} flex min-h-dvh items-center px-4 py-5 sm:px-6 sm:py-10`}>
    {glass&&<><Image src={landingPhoto(loginAppearance.loginBackgroundPreset,loginAppearance.loginBackgroundId)} alt="" fill priority sizes="100vw" className="-z-20 object-cover"/><div className="auth-glass-overlay absolute inset-0 -z-10" aria-hidden="true"/></>}
    <div className="mx-auto w-full max-w-6xl">
      <Link href="/" className={`mb-5 flex min-h-11 items-center gap-2 text-sm font-medium lg:hidden ${glass?"text-white":"text-primary"}`}><ArrowLeft className="size-4" aria-hidden="true"/>CB Atos 29 · Voltar ao site</Link>
      <Link href="/" aria-label="CB Atos 29: início" className="mx-auto mb-6 flex min-h-11 w-fit items-center"><BrandLogo light={glass} className="w-48 sm:w-56" /></Link>
      <div className="flex justify-center">
        <section className="w-full min-w-0 max-w-md">{children}</section>
      </div>
    </div>
  </div>;
}
