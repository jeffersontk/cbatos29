"use client";
import {useEffect,useRef} from 'react';

export function useEbdUpdates(refresh:()=>unknown) {
  const current=useRef(refresh);
  useEffect(()=>{current.current=refresh;},[refresh]);
  useEffect(()=>{
    const update=()=>{void current.current();};
    window.addEventListener('atos29:ebd-change',update);
    return()=>window.removeEventListener('atos29:ebd-change',update);
  },[]);
}
