import AboutSection from "@/components/home/AboutSection";
import OfferingsSection from "@/components/home/OfferingsSection";
import { landingTheme } from "@/lib/landing/theme";
import type { LandingSettings } from "@/lib/landing/types";
import type { EventRecord } from "@/lib/activities/types";
import LandingHero from "./LandingHero";
import LandingEvents from "./LandingEvents";
import Link from "next/link";
import { Play, ArrowUpRight } from "lucide-react";

export default function LandingContent({settings,preview=false,events=[]}:{settings:LandingSettings;preview?:boolean;events?:EventRecord[]}) {
  return <div style={landingTheme(settings.primaryColor)} className={preview?"landing-glass bg-transparent text-foreground [&_#home]:min-h-[540px]":"landing-glass bg-transparent text-foreground"}>
    <LandingHero settings={settings}/>
    <AboutSection settings={settings}/>
    <section id="assistir" aria-labelledby="watch-title" className="scroll-mt-20 bg-[#09090b] px-5 py-16 text-white sm:px-8 sm:py-24"><div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-[1fr_auto] md:items-center"><div><p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-white/60">Igreja onde você estiver</p><h2 id="watch-title" className="max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl">{settings.watchTitle}</h2><p className="mt-5 max-w-xl text-base leading-relaxed text-white/65">{settings.watchDescription}</p></div><Link href="/assistir" className="inline-flex min-h-14 w-fit items-center gap-4 rounded-md bg-white px-6 py-4 text-sm font-semibold text-[#09090b]"><Play className="size-5"/>Assistir aos cultos<ArrowUpRight className="size-4"/></Link></div></section>
    <LandingEvents events={events}/>
    {settings.donationEnabled&&<OfferingsSection settings={settings}/>}
  </div>;
}
