"use client";
import {useCallback,useEffect} from "react";

export function useUnsavedChanges(dirty:boolean) {
  const confirmDiscard=useCallback(()=>!dirty || window.confirm("Há alterações não salvas. Deseja descartá-las?"),[dirty]);
  useEffect(()=>{
    if(!dirty)return;
    const unload=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};
    const navigate=(event:MouseEvent)=>{
      if(event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
      const link=(event.target as Element)?.closest?.('a[href]') as HTMLAnchorElement|null;
      if(!link || link.target==="_blank" || link.hasAttribute('download'))return;
      const next=new URL(link.href,location.href);
      if(next.pathname===location.pathname && next.search===location.search)return;
      if(!confirmDiscard()){event.preventDefault();event.stopPropagation();}
    };
    window.addEventListener('beforeunload',unload);document.addEventListener('click',navigate,true);
    return()=>{window.removeEventListener('beforeunload',unload);document.removeEventListener('click',navigate,true);};
  },[dirty,confirmDiscard]);
  return confirmDiscard;
}
