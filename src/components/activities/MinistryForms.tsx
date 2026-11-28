import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ActivityPerson, MinistryRecord, MinistryVolunteer, ServingAssignmentRecord } from "@/lib/activities/types";

import { ActivityField, ActivityInput, ActivitySelect, isoFromLocal, localFromIso } from "./ActivityControls";

function value(data: FormData, name: string) {
  return String(data.get(name) ?? "").trim();
}

function FormActions({ busy, cancel, label }: { busy: boolean; cancel: () => void; label: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={busy}>{busy ? "Processando…" : label}</Button>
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
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void save({
      id: ministry?.id,
      name: value(data, "name"),
      description: value(data, "description"),
      leaderId: isAdmin ? value(data, "leaderId") : ministry?.leaderId,
      openRoles: value(data, "roles").split(/[,\n]/).map((role) => role.trim()).filter(Boolean),
    });
  }

  return (
    <form className="rounded-2xl border border-border/70 bg-muted/20 p-4" onSubmit={onSubmit}>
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
        <ActivityField label="Funções em aberto (separadas por vírgulas)">
          <Textarea name="roles" defaultValue={ministry?.openRoles.join(", ")} rows={2} placeholder="Recepção, organização" />
        </ActivityField>
        <FormActions busy={busy} cancel={cancel} label="Salvar ministério" />
      </fieldset>
    </form>
  );
}

export function MinistryVolunteerForm({
  ministry, volunteer, candidates, busy, save, cancel,
}: {
  ministry: MinistryRecord;
  volunteer?: MinistryVolunteer;
  candidates: ActivityPerson[];
  busy: boolean;
  save: (draft: Partial<MinistryVolunteer>) => Promise<void>;
  cancel: () => void;
}) {
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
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
    <form className="rounded-2xl border border-border/70 bg-muted/20 p-4" onSubmit={onSubmit}>
      <fieldset className="space-y-4" disabled={busy}>
        <legend className="text-sm font-semibold">{volunteer ? "Editar vínculo" : "Integrar voluntário"}</legend>
        {volunteer ? <p className="font-medium">{volunteer.memberName}</p> : (
          <ActivityField label="Membro">
            <ActivitySelect name="memberId" defaultValue="" required>
              <option value="">Selecione um membro</option>
              {candidates.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </ActivitySelect>
          </ActivityField>
        )}
        <ActivityInput label="Função" name="role" defaultValue={volunteer?.role} list="volunteer-role-suggestions" required />
        <datalist id="volunteer-role-suggestions">
          {ministry.openRoles.map((role) => <option key={role} value={role} />)}
        </datalist>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={volunteer?.active ?? true} /> Vínculo ativo
        </label>
        <FormActions busy={busy} cancel={cancel} label="Salvar vínculo" />
      </fieldset>
    </form>
  );
}

export function MinistryAssignmentForm({
  ministry, assignment, activeVolunteers, replace, busy, save, cancel,
}: {
  ministry: MinistryRecord;
  assignment?: ServingAssignmentRecord;
  activeVolunteers: MinistryVolunteer[];
  replace: boolean;
  busy: boolean;
  save: (draft: Partial<ServingAssignmentRecord>) => Promise<void>;
  cancel: () => void;
}) {
  const eligible = activeVolunteers.filter((person) => !replace || person.memberId !== assignment?.memberId);
  const [assignee, setAssignee] = useState(() =>
    eligible.some((person) => person.memberId === assignment?.memberId) ? assignment?.memberId ?? "" : "",
  );
  const [start, setStart] = useState(assignment ? localFromIso(assignment.startAt) : "");
  const selected = eligible.find((person) => person.memberId === assignee);
  const role = replace || assignee === assignment?.memberId ? assignment?.role : selected?.role;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const end = value(data, "endAt");
    void save({
      id: assignment?.id,
      ministryId: ministry.id,
      memberId: assignee,
      role: value(data, "role"),
      startAt: assignment && start === localFromIso(assignment.startAt) ? assignment.startAt : isoFromLocal(start),
      endAt: assignment && end === localFromIso(assignment.endAt) ? assignment.endAt : isoFromLocal(end),
      notes: value(data, "notes"),
    });
  }

  return (
    <form className="rounded-2xl border border-border/70 bg-muted/20 p-4" onSubmit={onSubmit}>
      <fieldset className="space-y-4" disabled={busy}>
        <legend className="text-sm font-semibold">{replace ? "Substituir voluntário" : assignment ? "Editar escala" : "Nova escala"}</legend>
        <ActivityField label={replace ? "Novo voluntário" : "Voluntário"}>
          <ActivitySelect name="memberId" value={assignee} onChange={(event) => setAssignee(event.target.value)} required>
            <option value="">Selecione um voluntário ativo</option>
            {eligible.map((person) => <option key={person.id} value={person.memberId}>{person.memberName}</option>)}
          </ActivitySelect>
        </ActivityField>
        <ActivityInput key={assignee} label="Função" name="role" defaultValue={role} required />
        <div className="grid gap-3 sm:grid-cols-2">
          <ActivityInput label="Início" type="datetime-local" name="startAt" value={start} onChange={(event) => setStart(event.target.value)} required />
          <ActivityInput label="Término" type="datetime-local" name="endAt" defaultValue={assignment && localFromIso(assignment.endAt)} min={start || undefined} required />
        </div>
        <ActivityField label="Observações">
          <Textarea name="notes" rows={3} defaultValue={assignment?.notes} maxLength={2000} />
        </ActivityField>
        <FormActions busy={busy} cancel={cancel} label={replace ? "Confirmar substituição" : "Salvar escala"} />
      </fieldset>
    </form>
  );
}
