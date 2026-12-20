"use client";
import ThemeSelector from "@/components/theme/ThemeSelector";
import SundayEbdHighlight from '@/components/member/SundayEbdHighlight';

import Link from 'next/link';
import BrandLogo from '@/components/BrandLogo';
import {usePathname,useRouter} from 'next/navigation';
import {useState} from 'react';
import {ArrowUpRight,BookOpen,BriefcaseBusiness,CalendarDays,CheckCheck,Church,Download,House,LayoutGrid,LogOut,MoreHorizontal,Radio,Settings2,ShoppingBag,Ticket,UserRound,Users,UsersRound} from 'lucide-react';
import {Sheet,SheetContent,SheetTitle,SheetDescription,SheetTrigger} from '@/components/ui/sheet';
import {useNavigationSettings} from '@/components/NavigationSettings';
import OnboardingDialog from '@/components/member/OnboardingDialog';
import {portalNavigation,portalModuleTabs,portalActiveKey,type PortalItem} from '@/lib/portal/navigation';
import type {AppSession} from '@/lib/auth/session';
import {cn} from '@/lib/utils';

const icons:Record<string,typeof House>={home:House,cells:UsersRound,events:Ticket,ebd:BookOpen,calendar:CalendarDays,ministries:Church,serving:CheckCheck,members:Users,store:ShoppingBag,entrepreneurs:BriefcaseBusiness,settings:Settings2,broadcast:Radio,account:UserRound,orders:ShoppingBag,business:BriefcaseBusiness};

export default function PortalShell({session,children}:{session:AppSession;children?:React.ReactNode}){
  const pathname=usePathname()??'/portal';
  const router=useRouter();
  const [menuOpen,setMenuOpen]=useState(false);
  const {branding}=useNavigationSettings();
  const groups=portalNavigation(session);
  const active=portalActiveKey(pathname);
  const current=groups.flatMap(group=>group.items).find(item=>item.key===active);
  const tabs=active==='ebd'&&pathname!=='/portal/ebd'&&pathname!=='/portal/ebd/gestao'?[]:portalModuleTabs(session,active);
  const bottom=groups[0].items.filter(item=>['home','cells','calendar'].includes(item.key));
  const primaryActive=bottom.some(item=>item.key===active);
  const shortName=session.name.trim().split(' ')[0];

  function itemLink(item:PortalItem,mobile=false){
    const Icon=icons[item.key]??LayoutGrid;
    const selected=active===item.key;
    return <Link key={item.key} href={item.href} onClick={()=>setMenuOpen(false)} aria-current={selected?'page':undefined}
      className={cn('flex min-h-11 min-w-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',selected?'bg-primary/10 text-primary':'text-muted-foreground hover:bg-muted hover:text-foreground',mobile&&'min-h-12')}>
      <Icon className="size-5 shrink-0" aria-hidden="true"/><span className="min-w-0 break-words">{item.label}</span>
    </Link>;
  }
  const logout=<form action="/logout" method="post"><button className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><LogOut className="size-5" aria-hidden="true"/>Sair da conta</button></form>;
  const installLink=<Link href="/instalar" onClick={()=>setMenuOpen(false)} className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Download className="size-5" aria-hidden="true"/>Instalar aplicativo</Link>;
  const siteLink=<Link href="/" className="flex min-h-11 items-center justify-between rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Site da igreja<ArrowUpRight className="size-4" aria-hidden="true"/></Link>;

  return <div className="portal-app min-h-dvh bg-background text-foreground">
    <a href="#portal-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-card focus:p-3 focus:ring-2 focus:ring-primary">Pular para o conteúdo</a>
    <aside aria-label="Navegação do portal" className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r bg-card lg:flex">
      <Link href="/portal" className="flex min-h-20 items-center gap-3 border-b px-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"><BrandLogo name={branding.name} light className="portal-brand w-28 max-w-full" /></Link>
      <nav className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 py-5">{groups.map(group=><div key={group.label} className="space-y-1"><p className="px-3 pb-1 text-xs font-medium text-muted-foreground">{group.label}</p>{group.items.map(item=>itemLink(item))}</div>)}</nav>
      <div className="shrink-0 space-y-1 border-t p-3"><ThemeSelector />{installLink}{siteLink}{logout}</div>
    </aside>
    <div className="min-w-0 lg:pl-60">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b bg-card px-4 sm:px-6 lg:hidden">
        <Link href="/portal" aria-label={`${branding.name}: início`} className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"><BrandLogo name={branding.name} light className="portal-brand w-[84px] sm:w-[104px]" /></Link>
        <span className="hidden text-sm font-medium text-muted-foreground lg:block">{current?.label??'Portal'}</span>
        <Link href="/portal/conta" aria-label={`Perfil de ${session.name}`} className="flex min-h-11 shrink-0 items-center gap-2 rounded-full px-1 pr-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="flex size-9 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">{shortName.slice(0,1)}</span><span className="hidden max-w-36 truncate sm:inline">{shortName}</span></Link>
      </header>
      <main id="portal-content" tabIndex={-1} className="mx-auto min-w-0 max-w-[1440px] space-y-6 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 outline-none sm:px-6 lg:px-8 lg:pb-10 lg:pt-8">
        {tabs.length>1&&<nav aria-label={`Opções de ${current?.label??'módulo'}`} className="flex min-w-0 gap-1 border-b">{tabs.map(tab=>{
          const selected=tab.key==='management'?pathname===tab.href||pathname.startsWith(tab.href+'/'):!pathname.includes('/gestao');
          return <Link key={tab.key} href={tab.href} aria-current={selected?'page':undefined} className={cn('flex min-h-12 items-center border-b-2 px-4 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',selected?'border-primary text-primary':'border-transparent text-muted-foreground hover:text-foreground')}>{tab.label}</Link>;
        })}</nav>}
        <SundayEbdHighlight key={session.memberId} session={session}/>
        {children}
      </main>
    </div>
    <Sheet open={menuOpen} onOpenChange={setMenuOpen}><nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t bg-card px-2 pb-[env(safe-area-inset-bottom)] lg:hidden">
      {bottom.map(item=>{const Icon=icons[item.key];return <Link key={item.key} href={item.href} aria-current={active===item.key?'page':undefined} className={cn('flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',active===item.key?'text-primary':'text-muted-foreground')}><Icon className="size-5" aria-hidden="true"/>{item.label}</Link>;})}
      <SheetTrigger asChild><button type="button" className={cn('flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',!primaryActive?'text-primary':'text-muted-foreground')}><MoreHorizontal className="size-5" aria-hidden="true"/>Mais</button></SheetTrigger>
    </nav>
    <SheetContent side="bottom" className="portal-app flex max-h-[88dvh] flex-col rounded-t-2xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
      <SheetTitle className="pr-10 text-left">Seu portal</SheetTitle><SheetDescription className="sr-only">Navegue pelos módulos e responsabilidades da sua conta.</SheetDescription>
      <nav aria-label="Todos os módulos" className="min-h-0 space-y-5 overflow-y-auto overscroll-contain">{groups.map(group=><div key={group.label} className="space-y-1"><p className="px-3 text-xs font-medium text-muted-foreground">{group.label}</p><div className="grid grid-cols-1 sm:grid-cols-2">{group.items.map(item=>itemLink(item,true))}</div></div>)}<div className="border-t pt-2"><ThemeSelector />{installLink}{siteLink}{logout}</div></nav>
    </SheetContent></Sheet>
    <OnboardingDialog onCompleted={()=>router.refresh()}/>
  </div>;
}
