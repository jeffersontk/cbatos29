"use client";

import {createContext,useContext,useEffect,useRef,useState,useSyncExternalStore,type ReactNode} from "react";
interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{outcome:"accepted"|"dismissed"}>;
}
const PwaContext=createContext({canInstall:false,standalone:false,installed:false,isIos:false,ready:false,install:async()=>false});
export const usePwa=()=>useContext(PwaContext);

const serverFalse=()=>false;
const subscribePlatform=()=>()=>{};
const iosSnapshot=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const displaySnapshot=()=>window.matchMedia("(display-mode: standalone)").matches||!!(navigator as Navigator & {standalone?:boolean}).standalone;
function subscribeDisplay(listener:()=>void){
  const media=window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change",listener);
  return ()=>media.removeEventListener("change",listener);
}

export default function PwaProvider({children}:{children:ReactNode}) {
  const prompt=useRef<InstallPrompt|null>(null);
  const [canInstall,setCanInstall]=useState(false);
  const standalone=useSyncExternalStore(subscribeDisplay,displaySnapshot,serverFalse);
  const [installed,setInstalled]=useState(false);
  const isIos=useSyncExternalStore(subscribePlatform,iosSnapshot,serverFalse);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    const onPrompt=(event:Event)=>{event.preventDefault();prompt.current=event as InstallPrompt;setCanInstall(true);};
    const onInstalled=()=>{prompt.current=null;setCanInstall(false);setInstalled(true);};
    window.addEventListener("beforeinstallprompt",onPrompt);
    window.addEventListener("appinstalled",onInstalled);
    let active=true;
    let registration:ServiceWorkerRegistration|undefined;
    let lastCheck=Date.now();
    // Development keeps hot reload free from persistent service-worker state.
    if(process.env.NODE_ENV==="production"&&window.isSecureContext&&"serviceWorker" in navigator){
      navigator.serviceWorker.register("/sw.js",{scope:"/",updateViaCache:"none"}).then(async reg=>{
        registration=reg;
        await navigator.serviceWorker.ready;
        if(active)setReady(true);
      }).catch(()=>{ /* Installation instructions remain available without a worker. */ });
    }
    const update=()=>{
      if(document.visibilityState==="visible"&&registration&&Date.now()-lastCheck>60*60*1000){lastCheck=Date.now();void registration.update().catch(()=>{});}
    };
    document.addEventListener("visibilitychange",update);
    return ()=>{active=false;window.removeEventListener("beforeinstallprompt",onPrompt);window.removeEventListener("appinstalled",onInstalled);document.removeEventListener("visibilitychange",update);};
  },[]);
  async function install(){
    const event=prompt.current;if(!event)return false;
    prompt.current=null;setCanInstall(false);
    await event.prompt();
    return (await event.userChoice).outcome==="accepted";
  }
  return <PwaContext.Provider value={{canInstall,standalone,installed,isIos,ready,install}}>{children}</PwaContext.Provider>;
}
