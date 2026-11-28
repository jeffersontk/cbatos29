import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, Play } from "lucide-react";
import { landingPhoto } from "@/lib/landing/photos";
import type { LandingSettings } from "@/lib/landing/types";

export default function LandingHero({settings}:{settings:LandingSettings}) {
  const photo=landingPhoto(settings.imagePreset,settings.imageId);
  return <section id="home" aria-labelledby="hero-title" className="relative isolate flex min-h-[680px] scroll-mt-20 items-center overflow-hidden bg-[#09090b] text-white sm:min-h-[760px]">
    <Image src={photo} alt={settings.imageAlt} fill priority unoptimized={!!settings.imageId} sizes="100vw" className="object-cover object-[60%_center]"/>
    <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/60 to-black/20"/>
    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"/>
    <div className="relative mx-auto w-full max-w-6xl px-5 pb-28 pt-36 sm:px-8 sm:pb-36 sm:pt-44">
      <div className="glass-hero-content">
      <p className="mb-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.22em] text-white/85"><span className="h-px w-8 bg-white/70"/>{settings.siteName} · Seja bem-vindo</p>
      <h1 id="hero-title" className="max-w-3xl break-words text-[clamp(2.8rem,7vw,6rem)] font-bold leading-[1.02] tracking-[-0.045em]">{settings.heroTitle}</h1>
      <p className="mt-7 max-w-lg text-base leading-relaxed text-white/80 sm:text-lg">{settings.heroDescription}</p>
      <div className="mt-9 flex flex-wrap gap-3"><Link href="/sobre" className="inline-flex min-h-12 items-center gap-5 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white hover:brightness-110">Conheça a igreja<ArrowUpRight className="size-4"/></Link><Link href="/assistir" className="inline-flex min-h-12 items-center gap-3 rounded-md bg-white px-6 py-3 text-sm font-semibold text-[#09090b] hover:bg-[#f4f4f5]"><Play className="size-4"/>Assistir online</Link></div>
      </div>
      <a href="#sobre" className="absolute bottom-9 left-5 inline-flex min-h-11 items-center gap-3 text-xs text-white/75 sm:left-8"><ArrowDown className="size-4"/>Uma comunidade. Muitas histórias.</a>
    </div>
  </section>;
}
