"use client";
import {createContext, useContext, type ReactNode} from "react";
type Settings={branding:{name:string;subtitle:string};showDonation:boolean;address?:string;serviceTimes?:string;footerText?:string};
const NavigationSettings=createContext<Settings>({branding:{name:"CB Atos 29",subtitle:"Comunidade Batista"},showDonation:true});
export const useNavigationSettings=()=>useContext(NavigationSettings);
export default function NavigationSettingsProvider({settings,children}:{settings:Settings;children:ReactNode}){
  return <NavigationSettings.Provider value={settings}>{children}</NavigationSettings.Provider>;
}
