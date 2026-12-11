import {ebdSchedule} from "@/lib/landing/institutional";
import Image from "next/image";
import Link from "next/link";
import { landingPhoto } from "@/lib/landing/photos";
import type { LandingSettings } from "@/lib/landing/types";

export default function LandingHero({settings}:{settings:LandingSettings}) {
  const photo=landingPhoto(settings.imagePreset,settings.imageId);
  const celebrations=settings.serviceTimes.replace(/^Cultos aos domingos:\s*/i, "").split(/\s*[·|]\s*/).join(" | ");
  return <section id="home" aria-labelledby="hero-title" className="relative isolate flex min-h-[680px] scroll-mt-20 items-center overflow-hidden bg-[#09090b] text-white sm:min-h-[760px]">
    <Image src={photo} alt={settings.imageAlt} fill priority unoptimized={!!settings.imageId} sizes="100vw" className="object-cover object-[60%_center]"/>
    <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/60 to-black/20"/>
    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"/>
    <div className="relative mx-auto w-full max-w-6xl px-5 pb-12 pt-20 sm:px-8 sm:pb-16 sm:pt-24">
      <div className="glass-hero-content">
      <p className="mb-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.22em] text-white/85"><span className="h-px w-8 bg-white/70"/>{settings.siteName} · Seja bem-vindo</p>
      <h1 id="hero-title" className="max-w-3xl break-words text-[clamp(2.8rem,7vw,6rem)] font-bold leading-[1.02] tracking-[-0.045em]">{settings.heroTitle}</h1>
      <p className="mt-7 max-w-lg text-base leading-relaxed text-white/80 sm:text-lg">{settings.heroDescription}</p>
      <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Link href="/sobre" className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-white px-8 py-3 text-center text-sm font-semibold text-primary transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black">Venha nos conhecer</Link>
        <a href="#informacoes-celebracoes" className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-white/35 bg-white/10 px-8 py-3 text-center text-sm font-semibold text-white backdrop-blur-xl transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Participe de uma celebração</a>
      </div>
      </div>
      <div id="informacoes-celebracoes" className="mt-8 grid scroll-mt-24 gap-4 md:mt-12 md:grid-cols-3" aria-label="Horários e localização">
        {[
          {title:"EBD",text:ebdSchedule},
          {title:"Celebrações",text:celebrations},
          {title:"Estamos em",text:settings.address},
        ].map(item => <div key={item.title} className="flex min-w-0 flex-col items-center justify-center gap-3 rounded-3xl border border-white/20 bg-white/10 px-5 py-6 text-center shadow-lg backdrop-blur-xl md:min-h-32">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">{item.title}</h2>
          <p className="break-words text-lg font-bold leading-snug text-white sm:text-xl">{item.text}</p>
        </div>)}
      </div>
    </div>
  </section>;
}
