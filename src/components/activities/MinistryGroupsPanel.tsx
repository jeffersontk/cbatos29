"use client";

import { useState, type FormEvent } from "react";
import { ChevronRight, UsersRound } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import SearchableMemberSelect from "./SearchableMemberSelect";
import PaginatedList from "@/components/common/PaginatedList";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ActivityPerson, MinistryRecord, MinistryGroup, MinistryGroupMember, MinistryVolunteer } from "@/lib/activities/types";
import { ActivityField, ActivityInput, ActivitySelect, type ActivityManager } from "./ActivityControls";

export default function MinistryGroupsPanel({ ministry, groups, members, volunteers, leader, canManage, busy, run }: {
  ministry: MinistryRecord; groups: MinistryGroup[]; members: MinistryGroupMember[];
  leader: ActivityPerson; volunteers: MinistryVolunteer[]; canManage: boolean; busy: boolean; run: ActivityManager["run"];
}) {
  const leaderCandidates = [{ id: leader.id, name: leader.name }, ...volunteers.filter((person) => person.memberId !== leader.id).map((person) => ({ id: person.memberId, name: person.memberName }))];
  const [selectedId, setSelectedId] = useState<string>();
  const selected = groups.find(group => group.id === selectedId);
  const [editor, setEditor] = useState<MinistryGroup | "new">();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (await run("ministry.group.save", { group: { id: editor !== "new" ? editor?.id : undefined, ministryId: ministry.id, name: String(fields.get("name") ?? "").trim(), leaderId: String(fields.get("leaderId") ?? "") } })) setEditor(undefined);
  }
  async function archive(group: MinistryGroup) {
    if (!group.archived && !window.confirm(`Arquivar o subgrupo ${group.name}?`)) return;
    await run("ministry.group.save", { group: { ...group, archived: !group.archived } });
  }
  return <Card className="border-border/70">
    <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0">
      <div className="space-y-2"><CardTitle className="text-xl">Subgrupos</CardTitle><CardDescription>Organize equipes e lideranças para as escalas.</CardDescription></div>
      {canManage && <Button size="sm" type="button" disabled={busy} onClick={() => setEditor("new")}>Novo subgrupo</Button>}
    </CardHeader>
    <CardContent className="space-y-4">
      {canManage && editor && <form key={typeof editor === "string" ? editor : editor.id} onSubmit={save} className="space-y-3 rounded-2xl border p-4">
        <fieldset disabled={busy} className="space-y-3"><legend className="font-semibold">{editor === "new" ? "Novo subgrupo" : "Editar subgrupo"}</legend>
          <ActivityInput label="Nome do subgrupo" name="name" defaultValue={editor !== "new" ? editor.name : ""} required maxLength={160} />
          <ActivityField label="Líder do subgrupo"><ActivitySelect name="leaderId" defaultValue={editor !== "new" ? editor.leaderId : ""} required>
            <option value="">Selecione um voluntário ativo</option>{leaderCandidates.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </ActivitySelect></ActivityField>
          <div className="flex flex-wrap gap-2"><Button type="submit">Salvar subgrupo</Button><Button type="button" variant="outline" onClick={() => setEditor(undefined)}>Fechar formulário</Button></div>
        </fieldset>
      </form>}

      {!groups.length ? <p className="text-sm text-muted-foreground">Nenhum subgrupo cadastrado.</p> : (
        <PaginatedList items={groups} label="Subgrupos" resetKey={ministry.id}>{page => (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {page.map(group => {
              const count = members.filter(member => member.groupId === group.id).length;
              return <li key={group.id} className="min-w-0">
                <button type="button" onClick={() => setSelectedId(group.id)} aria-label={`Ver detalhes do subgrupo ${group.name}`} className="flex h-full w-full items-start justify-between gap-3 rounded-2xl border border-border/70 bg-background p-4 text-left transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="min-w-0 space-y-2">
                    <span className="block break-words font-semibold">{group.name}{group.archived ? " (arquivado)" : ""}</span>
                    <span className="block break-words text-sm text-muted-foreground">Líder · {group.leaderName}</span>
                    <span className="flex items-center gap-2 text-sm text-muted-foreground"><UsersRound className="size-4 shrink-0" aria-hidden="true" />{count} {count === 1 ? "integrante" : "integrantes"}</span>
                  </span>
                  <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>;
            })}
          </ul>
        )}</PaginatedList>
      )}
      <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open) setSelectedId(undefined); }}>
        {selected && <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{selected.name}{selected.archived ? " (arquivado)" : ""}</DialogTitle><DialogDescription>Líder · {selected.leaderName}</DialogDescription></DialogHeader>
          {canManage && <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => { setEditor(selected); setSelectedId(undefined); }}>Editar subgrupo</Button>
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void archive(selected)}>{selected.archived ? "Reativar subgrupo" : "Arquivar subgrupo"}</Button>
          </div>}
          <GroupMembers key={selected.id} group={selected} members={members.filter(member => member.groupId === selected.id)} volunteers={volunteers} canManage={canManage} busy={busy} run={run} />
        </DialogContent>}
      </Dialog>
    </CardContent>
  </Card>;
}

function GroupMembers({group, members, volunteers, canManage, busy, run}: {
  group: MinistryGroup; members: MinistryGroupMember[]; volunteers: MinistryVolunteer[];
  canManage: boolean; busy: boolean; run: ActivityManager["run"];
}) {
  const [memberId, setMemberId] = useState("");
  const [message, setMessage] = useState("");
  const available = volunteers.filter(volunteer => volunteer.active && !members.some(member => member.memberId === volunteer.memberId));
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!available.some(person => person.memberId === memberId)) return;
    const result = await run("ministry.group.member", {groupId: group.id, memberId, active: true});
    setMessage(result ? "Integrante adicionado ao subgrupo." : "Não foi possível adicionar o integrante. Tente novamente.");
    if (result) setMemberId("");
  }
  async function remove(person: MinistryGroupMember) {
    const result = await run("ministry.group.member", {groupId: group.id, memberId: person.memberId, active: false});
    setMessage(result ? "Integrante removido do subgrupo." : "Não foi possível remover o integrante. Tente novamente.");
  }
  return <div className="min-w-0 space-y-4">
    {message && <p role="status" className="text-sm">{message}</p>}
    <section aria-label="Integrantes do subgrupo" className="space-y-3">
      <h3 className="font-semibold">Integrantes ({members.length})</h3>
      {!members.length ? <p className="text-sm text-muted-foreground">Nenhum integrante neste subgrupo.</p> : <PaginatedList items={members} label={`Integrantes de ${group.name}`} resetKey={group.id}>{people => <ul className="divide-y rounded-xl border">{people.map(person => {
        const volunteer = volunteers.find(volunteer => volunteer.memberId === person.memberId);
        return <li key={person.memberId} className="flex flex-wrap items-center justify-between gap-2 p-3">
          <div className="min-w-0"><p className="break-words text-sm font-medium">{person.memberName}</p><p className="break-words text-xs text-muted-foreground">{person.memberId === group.leaderId ? "Líder do subgrupo" : volunteer?.role ?? "Integrante"}</p></div>
          {canManage && !group.archived && <Button type="button" size="sm" variant="ghost" disabled={busy} aria-label={`Remover ${person.memberName} de ${group.name}`} onClick={() => void remove(person)}>Remover integrante</Button>}
        </li>;
      })}</ul>}</PaginatedList>}
    </section>
    {canManage && !group.archived && <section className="space-y-3 border-t pt-4" aria-label="Adicionar integrante">
      <h3 className="font-semibold">Adicionar integrante</h3>
      {available.length ? <form onSubmit={add} className="space-y-3">
        <p className="text-sm text-muted-foreground">Procure um voluntário ativo deste ministério.</p>
        <SearchableMemberSelect openAbove label={`Adicionar integrante a ${group.name}`} options={available.map(person => ({id: person.memberId, name: person.memberName}))} value={memberId} onChange={setMemberId} disabled={busy} />
        <Button type="submit" disabled={busy || !available.some(person => person.memberId === memberId)}>Adicionar integrante</Button>
      </form> : <p className="text-sm text-muted-foreground">Todos os voluntários ativos já fazem parte deste subgrupo. Para adicionar outra pessoa, integre-a primeiro ao ministério.</p>}
    </section>}
  </div>;
}
