"use client";
import Link from "next/link";
import BrandLogo from "./BrandLogo";
import {useNavigationSettings} from "./NavigationSettings";
import {ebdSchedule} from "@/lib/landing/institutional";
export default function Footer({compact=false,footerText}:{compact?:boolean;footerText?:string}){
 const settings=useNavigationSettings();
 return <footer className="border-t border-white/15 bg-[#080f1c] px-4 py-8 text-sm text-slate-200"><div className="mx-auto max-w-6xl space-y-5">{!compact&&<div className="grid gap-5 sm:grid-cols-3"><div><Link href="/" aria-label={`${settings.branding.name}: início`} className="inline-flex min-h-11 items-center"><BrandLogo name={settings.branding.name} light lazy className="w-[124px] max-w-full" /></Link></div><div className="space-y-2"><p>{settings.address}</p><p>{settings.serviceTimes}</p><p>EBD: {ebdSchedule}</p></div><nav aria-label="Acessos do rodapé" className="flex flex-col"><Link className="inline-flex min-h-11 items-center" href="/login">Entrar ou criar conta</Link><Link className="inline-flex min-h-11 items-center" href="/calendar">Agenda pública</Link><Link className="inline-flex min-h-11 items-center" href="/sobre">Conhecer a igreja</Link></nav></div>}<Link href="/instalar" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">Instalar aplicativo</Link><p>© {new Date().getFullYear()} {footerText??settings.footerText??settings.branding.name}</p></div></footer>;
}
