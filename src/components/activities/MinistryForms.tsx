import { useState, type FormEvent } from "react";
import { useFormChanges } from "@/hooks/useFormChanges";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ActivityPerson, MinistryGroup, MinistryRecord, MinistryScheduleDraft, MinistryServiceKey, MinistryVolunteer, ServingAssignmentRecord } from "@/lib/activities/types";
import { ministryServices } from "@/lib/activities/services";
import SearchableMemberSelect from "./SearchableMemberSelect";
import MinistryRoleSelect,{type CreateMinistryRole} from "./MinistryRoleSelect";

import { ActivityField, ActivityInput, ActivitySelect, isoFromLocal, localFromIso } from "./ActivityControls";

function value(data: FormData, name: string) {
  return String(data.get(name) ?? "").trim();
}

function FormActions({ busy, cancel, label, disabled = false }: { busy: boolean; cancel: () => void; label: string; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={busy || disabled}>{busy ? "Processando…" : label}</Button>
      <Button type="button" variant="outline" disabled={busy} onClick={cancel}>Fechar formulário</Button>
    </div>
  );
}

export function MinistryDetailsForm({
  ministry, leaders, isAdmin, busy, save, cancel,
}: {
  ministry?: MinistryRecord;
  leaders: ActivityPerson[];
  isAdmin: boolean;
  busy: boolean;
  save: (draft: Partial<MinistryRecord>) => Promise<void>;
  cancel: () => void;
}) {
  const { attachForm, dirty, onChange: trackChange, onClick: trackClick, confirmDiscard } = useFormChanges();
  const [additionalLeaderIds,setAdditionalLeaderIds]=useState(ministry?.additionalLeaderIds??[]);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void save({
      id: ministry?.id,
      name: value(data, "name"),
      description: value(data, "description"),
      leaderId: isAdmin ? value(data, "leaderId") : ministry?.leaderId,
      additionalLeaderIds: isAdmin ? additionalLeaderIds.filter(id=>id!==value(data,"leaderId")) : undefined,
      openRoles: ministry?.openRoles ?? [],
    });
  }

  return (
    <form ref={attachForm} data-dirty={dirty ? "true" : undefined} onChange={trackChange} onClick={trackClick} className="rounded-2xl border border-border/70 bg-muted/20 p-4" onSubmit={onSubmit}>
      <fieldset className="space-y-4" disabled={busy}>
        <legend className="text-sm font-semibold">{ministry ? "Editar ministério" : "Novo ministério"}</legend>
        <ActivityInput label="Nome" name="name" defaultValue={ministry?.name} required />
        {isAdmin && (
          <ActivityField label="Responsável">
            <ActivitySelect name="leaderId" defaultValue={ministry?.leaderId ?? ""} required>
              <option value="">Selecione o responsável</option>
              {leaders.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </ActivitySelect>
          </ActivityField>
        )}
        <ActivityField label="Descrição">
          <Textarea name="description" defaultValue={ministry?.description} rows={3} maxLength={3000} />
        </ActivityField>
        {isAdmin&&<fieldset className="space-y-2"><legend className="text-sm font-medium">Outras lideranças</legend><div className="max-h-48 overflow-y-auto rounded-lg border p-2">{leaders.map(person=><label key={person.id} className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={additionalLeaderIds.includes(person.id)} onChange={e=>setAdditionalLeaderIds(ids=>e.target.checked?[...ids,person.id]:ids.filter(id=>id!==person.id))}/><span className="break-words">{person.name}</span></label>)}</div></fieldset>}
      <FormActions busy={busy} cancel={() => { if (confirmDiscard()) cancel(); }} label="Salvar ministério" />
      </fieldset>
    </form>
  );
}

export function MinistryVolunteerForm({
  ministry, volunteer, candidates, busy, save, cancel,createRole,
}: {
  ministry: MinistryRecord;
  volunteer?: MinistryVolunteer;
  candidates: ActivityPerson[];
  createRole?:CreateMinistryRole;
  busy: boolean;
  save: (draft: Partial<MinistryVolunteer>) => Promise<void>;
  cancel: () => void;
}) {
  const { attachForm, dirty, onChange: trackChange, onClick: trackClick, confirmDiscard } = useFormChanges();
  const [memberId,setMemberId]=useState("");
  const [memberError,setMemberError]=useState("");
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if(!volunteer&&!candidates.some(person=>person.id===memberId)){setMemberError("Selecione um membro nos resultados da busca.");return;}
    const active = data.has("active");
    if (volunteer?.active && !active && !window.confirm(`Desativar o vínculo de ${volunteer.memberName} e cancelar suas escalas futuras neste ministério?`)) return;
    void save({
      id: volunteer?.id,
      ministryId: ministry.id,
      memberId: volunteer?.memberId ?? value(data, "memberId"),
      role: value(data, "role"),
      active,
    });
  }

  return (
    <form ref={attachForm} data-dirty={dirty ? "true" : undefined} onChange={trackChange} onClick={trackClick} className="rounded-2xl border border-border/70 bg-muted/20 p-4" onSubmit={onSubmit}>
      <fieldset className="space-y-4" disabled={busy}>
        <legend className="text-sm font-semibold">{volunteer ? "Editar vínculo" : "Integrar voluntário"}</legend>
        {volunteer ? <p className="font-medium">{volunteer.memberName}</p> : (
          <ActivityField label="Membro">
            <SearchableMemberSelect options={candidates} value={memberId} onChange={id=>{setMemberId(id);setMemberError("");}} disabled={busy}/>
            {memberError&&<span role="alert" className="text-sm text-destructive">{memberError}</span>}
          </ActivityField>
        )}
        <ActivityField label="Função">
          <MinistryRoleSelect roles={ministry.openRoles} initialValue={volunteer?.role} historicalRole={volunteer?.role} allowFallback createRole={createRole} busy={busy}/>
        </ActivityField>
        {!ministry.openRoles.length && <p className="text-sm text-muted-foreground">Sem funções cadastradas, o vínculo usa a função Voluntário. A liderança pode cadastrar funções no ministério.</p>}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={volunteer?.active ?? true} /> Vínculo ativo
        </label>
        <FormActions busy={busy} cancel={() => { if (confirmDiscard()) cancel(); }} label="Salvar vínculo" />
      </fieldset>
    </form>
  );
}

export function MinistryAssignmentForm({
  ministry, assignment, activeVolunteers, groups = [], groupMembers = [], allowUngrouped = true, replace, busy, save, cancel,createRole,
}: {
  ministry: MinistryRecord;
  assignment?: ServingAssignmentRecord;
  createRole?:CreateMinistryRole;
  activeVolunteers: MinistryVolunteer[];
  groups?: MinistryGroup[];
  groupMembers?: { groupId: string; memberId: string }[];
  allowUngrouped?: boolean;
  replace: boolean;
  busy: boolean;
  save: (draft: MinistryScheduleDraft) => Promise<void>;
  cancel: () => void;
}) {
  const { attachForm, dirty, onChange: trackChange, onClick: trackClick, confirmDiscard } = useFormChanges();
  const [groupId, setGroupId] = useState(assignment?.groupId ?? (allowUngrouped ? "" : groups[0]?.id ?? ""));
  const eligible = activeVolunteers.filter((person) => (!groupId || groups.some(group=>group.id===groupId&&group.leaderId===person.memberId) || groupMembers.some((member) => member.groupId === groupId && member.memberId === person.memberId)) && (!replace || person.memberId !== assignment?.memberId));
  const [assignee, setAssignee] = useState(() =>
    eligible.some((person) => person.memberId === assignment?.memberId) ? assignment?.memberId ?? "" : "",
  );
  const [start, setStart] = useState(assignment ? localFromIso(assignment.startAt) : "");
  const [services, setServices] = useState<MinistryServiceKey[]>([]);
  const [error, setError] = useState("");
  const selected = eligible.find((person) => person.memberId === assignee);
  const role = assignment?.role ?? (ministry.openRoles.includes(selected?.role ?? "") ? selected?.role : "");
  const missingRoles = !assignment && !ministry.openRoles.length;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError("");
    if (!assignment && !services.length) { setError("Selecione ao menos um encontro."); return; }
    if (missingRoles) { setError("Cadastre ao menos uma função antes de criar escalas."); return; }
    const end = value(data, "endAt");
    if ((!allowUngrouped && !groupId) || (groupId && !groups.some((group) => group.id === groupId))) { setError("Selecione um subgrupo disponível."); return; }
    if (!eligible.some((person) => person.memberId === assignee)) { setError("Selecione um voluntário elegível nos resultados da busca."); return; }
    if (assignment && (!isoFromLocal(start) || !isoFromLocal(end) || isoFromLocal(start) >= isoFromLocal(end))) { setError("O término deve ser posterior ao início."); return; }
    void save({
      id: assignment?.id,
      ministryId: ministry.id,
      groupId: groupId || null,
      memberId: assignee,
      role: value(data, "role"),
      ...(assignment ? {
        startAt: start === localFromIso(assignment.startAt) ? assignment.startAt : isoFromLocal(start),
        endAt: end === localFromIso(assignment.endAt) ? assignment.endAt : isoFromLocal(end),
      } : { date: value(data, "date"), services }),
      notes: value(data, "notes"),
    });
  }

  return (
    <form ref={attachForm} data-dirty={dirty ? "true" : undefined} onChange={trackChange} onClick={trackClick} className="rounded-2xl border border-border/70 bg-muted/20 p-4" onSubmit={onSubmit}>
      <fieldset className="space-y-4" disabled={busy}>
        <legend className="text-sm font-semibold">{replace ? "Substituir voluntário" : assignment ? "Editar escala" : "Nova escala"}</legend>
        {(groups.length > 0 || assignment?.groupId) && <ActivityField label="Subgrupo">
          <ActivitySelect value={groupId} onChange={(event) => { setGroupId(event.target.value); setAssignee(""); }} required={!allowUngrouped}>
            {allowUngrouped && <option value="">Todo o ministério</option>}
            {assignment?.groupId && !groups.some((group) => group.id === assignment.groupId) && <option value={assignment.groupId} disabled>Subgrupo indisponível — selecione outro</option>}
            {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
          </ActivitySelect>
        </ActivityField>}
        <ActivityField label={replace ? "Novo voluntário" : "Voluntário"}>
          <SearchableMemberSelect options={eligible.map(person=>({id:person.memberId,name:person.memberName}))} value={assignee} onChange={setAssignee} label={replace?"Novo voluntário":"Voluntário"} disabled={busy}/>
        </ActivityField>
        <ActivityField label="Função">
          <MinistryRoleSelect key={assignee} roles={ministry.openRoles} initialValue={role} historicalRole={assignment?.role} createRole={createRole} busy={busy}/>
        </ActivityField>
        {missingRoles && <p role="status" className="text-sm text-muted-foreground">Cadastre ao menos uma função no ministério antes de criar escalas. Solicite o cadastro à liderança.</p>}
        {assignment ? <div className="grid gap-3 sm:grid-cols-2">
          <ActivityInput label="Início" type="datetime-local" name="startAt" value={start} onChange={(event) => setStart(event.target.value)} required />
          <ActivityInput label="Término" type="datetime-local" name="endAt" defaultValue={assignment && localFromIso(assignment.endAt)} min={start || undefined} required />
        </div> : <>
          <ActivityInput label="Data dos encontros" type="date" name="date" required />
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Encontros (selecione um ou mais)</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {ministryServices.map((service) => <label key={service.key} className="flex min-h-11 items-center gap-3 rounded-xl border p-3 text-sm">
                <input type="checkbox" name="services" value={service.key} checked={services.includes(service.key)} onChange={(event) => { setServices((current) => event.target.checked ? [...current, service.key] : current.filter((item) => item !== service.key)); setError(""); }} />
                {service.label}
              </label>)}
            </div>
          </fieldset>
          <p className="text-sm text-muted-foreground">A mesma pessoa não pode atuar em ministérios diferentes no mesmo encontro e data.</p>
        </>}
        <ActivityField label="Observações">
          <Textarea name="notes" rows={3} defaultValue={assignment?.notes} maxLength={2000} />
        </ActivityField>
        {error && <p role="alert" tabIndex={-1} className="text-sm text-destructive">{error}</p>}
        <FormActions busy={busy} disabled={missingRoles} cancel={() => { if (confirmDiscard()) cancel(); }} label={replace ? "Confirmar substituição" : "Salvar escala"} />
      </fieldset>
    </form>
  );
}
