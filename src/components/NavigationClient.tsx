"use client";
import {usePathname} from "next/navigation";
import {useNavigationSettings} from "./NavigationSettings";
import SiteHeader from "./SiteHeader";
import {siteNavigation} from "@/lib/navigation";
import type {AppSession} from "@/lib/auth/session";
export type NavigationProps={minimal?:boolean;branding?:{name:string;subtitle:string};showDonation?:boolean;authenticated?:boolean;session?:AppSession|null;position?:"fixed"|"sticky"};
export default function NavigationClient({branding,showDonation,authenticated=false,session=null,position="fixed"}:NavigationProps){
 const pathname=usePathname()??"";
 const shared=useNavigationSettings();
 const signedIn=Boolean(session)||authenticated;
 const navigation=siteNavigation(session,signedIn,showDonation??shared.showDonation,pathname.startsWith("/dashboard")?"management":pathname.startsWith("/member")?"member":"site");
 return <SiteHeader {...navigation} branding={branding??shared.branding} position={position} action={signedIn?undefined:{href:"/login",label:"Entrar"}}/>;
}
