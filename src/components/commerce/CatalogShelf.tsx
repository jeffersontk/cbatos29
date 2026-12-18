"use client";

import {useId,useRef,type ReactNode} from 'react';
import {ChevronLeft,ChevronRight,ArrowUpRight} from 'lucide-react';
import {Button} from '@/components/ui/button';

/** Native scrolling keeps touch, keyboard, and buttons available without autoplay. */
export default function CatalogShelf({title,children,onViewAll}:{title:string;children:ReactNode[];onViewAll?:()=>void}) {
  const id=useId();
  const track=useRef<HTMLDivElement>(null);
  function move(direction:number) {
    const element=track.current;
    if(element)element.scrollBy({left:direction*element.clientWidth*.85,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  if(!children.length)return null;
  return <section aria-labelledby={id} className="min-w-0 space-y-3">
    <div className="flex min-h-11 items-center justify-between gap-2">
      <h2 id={id} className="min-w-0 break-words text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>
      <div className="flex shrink-0 items-center gap-1">
        {onViewAll&&<Button variant="ghost" className="gap-1 px-2 text-xs sm:text-sm" onClick={onViewAll}>Ver todos<ArrowUpRight className="size-4" aria-hidden="true"/></Button>}
        {children.length>1&&<><Button variant="outline" size="icon" aria-label={`Anteriores em ${title}`} aria-controls={`${id}-items`} onClick={()=>move(-1)}><ChevronLeft aria-hidden="true"/></Button><Button variant="outline" size="icon" aria-label={`Próximos em ${title}`} aria-controls={`${id}-items`} onClick={()=>move(1)}><ChevronRight aria-hidden="true"/></Button></>}
      </div>
    </div>
    <div id={`${id}-items`} ref={track} role="region" aria-label={`Itens de ${title}`} tabIndex={0}
      className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-3 focus-visible:rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [scrollbar-width:thin]">
      {children.map((child,index)=><div key={index} className="w-[76%] max-w-[280px] shrink-0 snap-start scroll-mx-1 sm:w-[calc((100%_-_1.5rem)/3)] sm:max-w-none lg:w-[calc((100%_-_2.25rem)/4)]">{child}</div>)}
    </div>
  </section>;
}
