import Link from "next/link";
import { Play, Clock3, ArrowLeft } from "lucide-react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { getLandingDocument } from "@/lib/server/landing";
import { youtubeEmbed, youtubeArchive } from "@/lib/landing/youtube";
import { landingTheme } from "@/lib/landing/theme";

export const dynamic="force-dynamic";
export const metadata={title:"Assistir online | CB Atos 29",description:"Acompanhe as transmissões e os últimos cultos da CB Atos 29."};

export default function WatchPage() {
  const {settings}=getLandingDocument();
  const embed=youtubeEmbed(settings.watchUrl);
  const archive=youtubeArchive(settings.watchArchive).filter(item=>item.embed);
  return <div className="min-h-screen bg-[#f4f3ef]" style={landingTheme(settings.primaryColor)}>
    <Navigation minimal branding={{name:settings.siteName,subtitle:settings.siteSubtitle}} showDonation={settings.donationEnabled}/>
    <main className="pt-16 sm:pt-20">
      <header className="bg-[#09090b] px-5 pb-12 pt-12 text-white sm:px-8 sm:pb-20 sm:pt-16"><div className="mx-auto max-w-6xl"><Link href="/" className="mb-8 inline-flex min-h-11 items-center gap-2 text-sm text-white/65"><ArrowLeft className="size-4"/>Voltar para a home</Link><p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-white/60">Assistir online</p><h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">{settings.watchTitle}</h1><p className="mt-5 max-w-2xl leading-relaxed text-white/65">{settings.watchDescription}</p></div></header>
      <section aria-label="Transmissão do culto" className="px-5 py-10 sm:px-8 sm:py-16"><div className="mx-auto max-w-6xl">
        {embed ? <div className="aspect-video overflow-hidden rounded-xl bg-black"><iframe src={embed} title="Transmissão do culto" className="h-full w-full border-0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/></div> : <div className="flex min-h-64 flex-col items-center justify-center rounded-xl bg-[#18181b] px-6 py-12 text-center text-white sm:min-h-96"><Play className="mb-5 size-10 text-white/50"/><h2 className="text-2xl font-semibold">Nos encontramos no próximo culto.</h2><p className="mt-3 max-w-md text-sm leading-relaxed text-white/60">A transmissão será disponibilizada aqui assim que o link estiver definido.</p></div>}
        {settings.serviceTimes&&<p className="mt-5 flex items-start gap-2 text-sm text-[#52525b]"><Clock3 className="mt-0.5 size-4 shrink-0"/>{settings.serviceTimes}</p>}
      </div></section>
      <section aria-labelledby="archive-title" className="px-5 pb-16 sm:px-8 sm:pb-24"><div className="mx-auto max-w-6xl"><p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#71717a]">Continue conectado</p><h2 id="archive-title" className="mb-8 text-3xl font-bold tracking-tight sm:text-4xl">Últimos cultos</h2>{archive.length ? <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{archive.map((item,index)=><article key={`${item.embed}-${index}`} className="overflow-hidden rounded-xl border border-black/10 bg-white"><div className="aspect-video bg-black"><iframe src={item.embed!} title={item.title} loading="lazy" className="h-full w-full border-0" allow="encrypted-media; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/></div><h3 className="break-words p-5 text-lg font-semibold">{item.title}</h3></article>)}</div> : <p className="rounded-xl border border-black/10 bg-white p-6 text-sm text-[#52525b]">Em breve, você poderá rever os últimos cultos por aqui.</p>}</div></section>
    </main><Footer compact footerText={settings.footerText}/>
  </div>;
}
