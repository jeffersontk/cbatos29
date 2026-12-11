"use client";
import {useCallback,useEffect,useRef,type ComponentProps} from "react";
import {useFormChanges} from "@/hooks/useFormChanges";
export function confirmDraftDiscard(selector:string){
  return !document.querySelector(`${selector} [data-dirty="true"]`) || window.confirm("Há alterações não salvas. Deseja descartá-las?");
}
export default function TrackedForm({onChangeCapture,onResetCapture,...props}:ComponentProps<"form">){
  const {attachForm,dirty,onChange,reset}=useFormChanges();
  const form=useRef<HTMLFormElement|null>(null);
  const attach=useCallback((node:HTMLFormElement|null)=>{form.current=node;attachForm(node);},[attachForm]);
  useEffect(()=>{const node=form.current;const saved=()=>reset();node?.addEventListener('draft-saved',saved);return()=>node?.removeEventListener('draft-saved',saved);},[reset]);
  return <form {...props} ref={attach} data-dirty={dirty?"true":undefined} onChangeCapture={event=>{onChange();onChangeCapture?.(event);}} onResetCapture={event=>{queueMicrotask(reset);onResetCapture?.(event);}}/>;
}
