"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import EntrepreneurDirectory from "./EntrepreneurDirectory";
import { CommerceFeedback, useCommerceData } from "./CommerceControls";
import PaginatedList from "@/components/common/PaginatedList";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { CommerceSnapshot } from "@/lib/commerce/types";

export default function EntrepreneurShowcaseClient({initialData}: {initialData: CommerceSnapshot}) {
  const manager = useCommerceData(initialData, "member");
  const [selectedId,setSelectedId] = useState<string>();
  const [body,setBody] = useState("");
  const [drafts,setDrafts] = useState<Record<string,string>>({});
  const selected = manager.data.enterprises.find(item=>item.id===selectedId && item.status==="published");
  const comments = (manager.data.enterpriseComments ?? []).filter(comment=>comment.enterpriseId===selected?.id);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selected && await manager.run("enterprise.comment",{enterpriseId:selected.id,body})) { setBody(""); setDrafts(current=>({...current,[selected.id]:""})); }
  }
  if (!manager.data.viewer?.churchMember) return <p className="glass-panel rounded-2xl border p-5 text-sm">A vitrine é exclusiva para membros com vínculo reconhecido pela igreja. Solicite a verificação à administração. <Link className="inline-flex min-h-11 items-center text-primary underline" href="/member/perfil">Conferir meu cadastro</Link></p>;
  return <>
    <EntrepreneurDirectory enterprises={manager.data.enterprises} onComments={enterprise=>{if(selectedId)setDrafts(current=>({...current,[selectedId]:body}));setSelectedId(enterprise.id);setBody(drafts[enterprise.id] ?? "");manager.clearFeedback();}} />
    <Dialog open={Boolean(selected)} onOpenChange={open=>{if(!open){if(selectedId)setDrafts(current=>({...current,[selectedId]:body}));setSelectedId(undefined);}}}>
      {selected && <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Comentários · {selected.name}</DialogTitle><DialogDescription>Compartilhe sua experiência com este negócio. Evite divulgar dados pessoais.</DialogDescription></DialogHeader>
        <CommerceFeedback busy={manager.busy} feedback={manager.feedback}/>
        {!comments.length ? <p className="text-sm text-muted-foreground">Ainda não há comentários. Seja o primeiro a compartilhar sua experiência.</p> : <PaginatedList items={comments} label="Comentários" resetKey={selected.id}>{page=><ul className="space-y-3">{page.map(comment=><li key={comment.id} className="space-y-2 rounded-xl border p-3">
          <div className="flex flex-wrap justify-between gap-2"><p className="break-words text-sm font-semibold">{comment.authorName}</p><time className="text-xs text-muted-foreground" dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})}</time></div>
          <p className="whitespace-pre-wrap break-words text-sm">{comment.body}</p>
          {comment.canDelete && <Button type="button" size="sm" variant="ghost" disabled={manager.busy} onClick={()=>{if(window.confirm("Remover este comentário? Esta ação não pode ser desfeita."))void manager.run("enterprise.comment.remove",{id:comment.id});}}>Remover comentário</Button>}
        </li>)}</ul>}</PaginatedList>}
        <form onSubmit={submit} className="space-y-3 border-t pt-4"><label htmlFor="business-comment" className="text-sm font-medium">Seu comentário</label><Textarea id="business-comment" value={body} onChange={event=>setBody(event.target.value)} required maxLength={1000} disabled={manager.busy}/><Button type="submit" disabled={manager.busy || !body.trim()}>Publicar comentário</Button></form>
      </DialogContent>}
    </Dialog>
  </>;
}
