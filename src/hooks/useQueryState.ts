"use client";
import {useCallback,useEffect,useState,type Dispatch,type SetStateAction} from "react";

export function useQueryState(key:string,fallback=""):[string,Dispatch<SetStateAction<string>>] {
  const [value,setValue]=useState(fallback);
  useEffect(()=>{
    const read=()=>setValue(new URLSearchParams(location.search).get(key)??fallback);
    read();window.addEventListener('popstate',read);window.addEventListener('atos29:query-change',read);
    return()=>window.removeEventListener('popstate',read);window.removeEventListener('atos29:query-change',read);
  },[key,fallback]);
  const update=useCallback<Dispatch<SetStateAction<string>>>((next)=>{
    const current=new URLSearchParams(location.search).get(key)??fallback;
    const result=typeof next==="function"?next(current):next;
    setValue(result);
    const url=new URL(location.href);if(result && result!==fallback)url.searchParams.set(key,result);else url.searchParams.delete(key);
    if(!key.endsWith("-page")&&!key.endsWith("-size")&&!["member","event","class","assignment","group"].includes(key))for(const param of [...url.searchParams.keys()])if(param.endsWith("-page"))url.searchParams.delete(param);
    window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);window.dispatchEvent(new Event("atos29:query-change"));
  },[key,fallback]);
  return [value,update];
}
