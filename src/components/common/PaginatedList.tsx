"use client";

import { useId,useRef,useState,type ReactNode } from "react";
import { ChevronLeft,ChevronRight,ChevronsLeft,ChevronsRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { paginate,pageSizes } from "@/lib/pagination";

export default function PaginatedList<T>({items,label,children,resetKey="",initialPageSize=10}:{
  items:T[];label:string;children:(pageItems:T[])=>ReactNode;resetKey?:string;initialPageSize?:number;
}) {
  const key=JSON.stringify([resetKey,items.map(item=>item&&typeof item==="object"?("id" in item?item.id:"memberId" in item?item.memberId:item):item)]);
  const [position,setPosition]=useState({key,page:1,pageSize:initialPageSize});
  if(position.key!==key)setPosition({key,page:1,pageSize:position.pageSize});
  const result=paginate(items,position.key===key?position.page:1,position.pageSize);
  const id=useId();
  const top=useRef<HTMLDivElement>(null);
  const visible=items.length>10;
  function changePage(page:number,fromBottom=false) {
    setPosition({key,page,pageSize:result.pageSize});
    if(fromBottom) {
      top.current?.focus({preventScroll:true});
      top.current?.scrollIntoView({block:"start",behavior:"auto"});
    }
  }
  function navigation(bottom=false) {
    return <nav aria-label={`${label}: paginação ${bottom?"inferior":"superior"}`} className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs text-muted-foreground sm:text-sm">Página {result.page} de {result.pages}</p>
      <div className="flex items-center gap-1">
        <Button type="button" variant="outline" size="icon" aria-label={`Primeira página de ${label}`} disabled={result.page===1} onClick={()=>changePage(1,bottom)}><ChevronsLeft aria-hidden="true"/></Button>
        <Button type="button" variant="outline" size="icon" aria-label={`Página anterior de ${label}`} disabled={result.page===1} onClick={()=>changePage(result.page-1,bottom)}><ChevronLeft aria-hidden="true"/></Button>
        <Button type="button" variant="outline" size="icon" aria-label={`Próxima página de ${label}`} disabled={result.page===result.pages} onClick={()=>changePage(result.page+1,bottom)}><ChevronRight aria-hidden="true"/></Button>
        <Button type="button" variant="outline" size="icon" aria-label={`Última página de ${label}`} disabled={result.page===result.pages} onClick={()=>changePage(result.pages,bottom)}><ChevronsRight aria-hidden="true"/></Button>
      </div>
    </nav>;
  }
  return <div className="min-w-0 space-y-3" ref={top} tabIndex={-1} style={{scrollMarginTop:"8rem"}}>
    {visible&&<div className="space-y-3 rounded-xl border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" aria-live="polite" aria-atomic="true" className="text-sm font-medium">{result.start}–{result.end} de {result.total}</p>
        <label htmlFor={id} className="flex items-center gap-2 text-xs text-muted-foreground">Por página<select id={id} aria-label={`Registros por página de ${label}`} value={result.pageSize} onChange={event=>setPosition({key,page:1,pageSize:Number(event.target.value)})} className="h-11 rounded-lg border bg-background px-2 text-base text-foreground md:text-sm">{pageSizes.map(size=><option key={size} value={size}>{size}</option>)}</select></label>
      </div>
      {navigation()}
    </div>}
    {children(result.items)}
    {visible&&<div className="rounded-xl border bg-card p-3">{navigation(true)}</div>}
  </div>;
}
