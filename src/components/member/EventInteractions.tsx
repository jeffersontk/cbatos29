"use client";

import { useState, type FormEvent } from "react";
import { ActivityFeedback, type ActivityManager } from "@/components/activities/ActivityControls";
import PaginatedList from "@/components/common/PaginatedList";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { EventRecord } from "@/lib/activities/types";

export default function EventInteractions({event, manager, now}: {event:EventRecord; manager:ActivityManager; now:number}) {
  const [open,setOpen]=useState(false);
  const [body,setBody]=useState("");
  const comments=(manager.data.eventComments??[]).filter(comment=>comment.eventId===event.id);
  if(event.status!=="published" || Date.parse(event.endAt)>now) return null;
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(await manager.run("event.comment",{eventId:event.id,body}))setBody("");
  }
  return <div className="border-t pt-3">
    <Button type="button" size="sm" variant="outline" onClick={()=>{manager.clearFeedback();setOpen(true);}}>Como foi o evento? ({comments.length})</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Como foi · {event.title}</DialogTitle><DialogDescription>Compartilhe sua experiência e veja o que a comunidade achou deste evento.</DialogDescription></DialogHeader>
        <ActivityFeedback busy={manager.busy} feedback={manager.feedback}/>
        {!comments.length ? <p className="text-sm text-muted-foreground">Ainda não há comentários. Conte como foi sua experiência!</p> : <PaginatedList items={comments} label="Comentários do evento" resetKey={event.id}>{page=><ul className="space-y-3">{page.map(comment=><li key={comment.id} className="space-y-2 rounded-xl border p-3">
          <div className="flex flex-wrap justify-between gap-2"><p className="break-words text-sm font-semibold">{comment.authorName}</p><time dateTime={comment.createdAt} className="text-xs text-muted-foreground">{new Date(comment.createdAt).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})}</time></div>
          <p className="whitespace-pre-wrap break-words text-sm">{comment.body}</p>
          {comment.canDelete && <Button type="button" variant="ghost" size="sm" disabled={manager.busy} onClick={()=>{if(window.confirm("Remover este comentário? Esta ação não pode ser desfeita."))void manager.run("event.comment.remove",{id:comment.id});}}>Remover comentário</Button>}
        </li>)}</ul>}</PaginatedList>}
        <form onSubmit={submit} className="space-y-3 border-t pt-4"><label htmlFor={`event-comment-${event.id}`} className="text-sm font-medium">Sua experiência</label><Textarea id={`event-comment-${event.id}`} value={body} onChange={e=>setBody(e.target.value)} maxLength={1000} required disabled={manager.busy}/><Button type="submit" disabled={manager.busy || !body.trim()}>Publicar comentário</Button></form>
      </DialogContent>
    </Dialog>
  </div>;
}
