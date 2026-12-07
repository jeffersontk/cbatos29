import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { landingPhoto } from "@/lib/landing/photos";
import { landingDefaults } from "@/lib/landing/defaults";
import type { LandingSettings } from "@/lib/landing/types";

export default function AboutSection({settings=landingDefaults}:{settings?:LandingSettings}) {
  const photo=landingPhoto(settings.aboutImagePreset,settings.aboutImageId);
  return <section id="sobre" aria-labelledby="about-title" className="scroll-mt-20 bg-transparent px-5 py-16 text-foreground sm:px-8 sm:py-24">
    <div className="mx-auto grid max-w-6xl pb-0 lg:grid-cols-12 lg:pb-10">
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted lg:col-start-3 lg:col-end-13 lg:row-start-1 lg:aspect-[16/9]">
        <Image src={photo} alt={settings.aboutImageAlt} fill unoptimized={!!settings.aboutImageId} sizes="(min-width: 1280px) 960px, (min-width: 1024px) 80vw, 100vw" className="object-cover"/>
      </div>
      <div className="glass-about-copy relative z-10 mx-3 -mt-10 space-y-5 lg:col-start-1 lg:col-end-7 lg:row-start-1 lg:mx-0 lg:mt-28 lg:translate-y-10 lg:self-end">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">{settings.aboutLabel}</p>
        <h2 id="about-title" className="max-w-xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{settings.aboutTitle}</h2>
        <p className="max-w-xl whitespace-pre-line text-base leading-relaxed text-muted-foreground">{settings.aboutText.split(/\n\s*\n/).find(paragraph=>paragraph.trim())}</p>
        <Link href="/sobre" className="inline-flex min-h-12 items-center gap-3 border-b border-primary/30 py-3 text-sm font-semibold text-primary transition-colors hover:border-primary hover:text-primary/80">Conheça nossa história<ArrowUpRight className="size-4" aria-hidden="true"/></Link>
      </div>
    </div>
  </section>;
}
