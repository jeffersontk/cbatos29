"use client";
import TrackedForm, {confirmDraftDiscard} from "@/components/common/TrackedForm";

import { useRef, useState, type FormEvent } from "react";
import {
  Archive, CalendarClock, House, MapPin, Network, Plus, UserRound, Users,
} from "lucide-react";

import {
  formatManagementDate, ManagementFeedback, ManagementField, ManagementInput, ManagementSelect,
  textValue, useCommunityManagement, type CommunityManagement,
} from "@/components/community/ManagementControls";
import CellNetworksManagement, { CellNetworkBadge } from "@/components/community/CellNetworksManagement";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import PaginatedList from "@/components/common/PaginatedList";
import KpiCard from "@/components/dashboard/KpiCard";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { CellNetwork, CommunityCell, CommunitySnapshot, ExpansionRequest } from "@/lib/community/types";

type Props = {
  initialData: CommunitySnapshot;
  isAdmin: boolean;
  memberId?: string;
};

type CellEditorProps = {
  manager: CommunityManagement;
  cell: CommunityCell | undefined;
  assignableNetworks: CellNetwork[];
  canAssignLeaders: boolean;
  canManageNetworks: boolean;
  managedCellIds: Set<string>;
  onClose: () => void;
};

const requestStatuses = {
  pending: "Pendente",
  approved: "Aprovada",
  rejected: "Recusada",
};

const expansionStatuses = ["Em análise", "Em andamento", "Aprovado", "Encerrado", "Rejeitado"];

function CellForm({ manager, cell, assignableNetworks, canAssignLeaders, canManageNetworks, onClose }: Pick<CellEditorProps, "manager" | "cell" | "assignableNetworks" | "canAssignLeaders" | "canManageNetworks" | "onClose">) {
  const [leaderId, setLeaderId] = useState(cell?.leaderId ?? "");
  const [coLeaderId, setCoLeaderId] = useState(cell?.coLeaderId ?? "");
  const [extraLeaders,setExtraLeaders]=useState(cell?.additionalLeaderIds??[]);
  const eligibleLeaders = manager.data.cellLeaderCandidates ?? manager.data.members.filter((member) =>
    (!member.archived && member.approved && (member.roles.includes("cell_leader") || member.roles.includes("admin")))
  );

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (leaderId && leaderId === coLeaderId) { manager.showError("Selecione contas diferentes para as lideranças."); return; }
    const result = await manager.run("cell.save", {
      cell: {
        id: cell?.id,
        name: textValue(fields, "name"),
        neighborhood: textValue(fields, "neighborhood"),
        postalCode: textValue(fields,"postalCode"),
        schedule: textValue(fields, "schedule"),
        focus: textValue(fields, "focus"),
        leaderId: canAssignLeaders ? leaderId || null : undefined,
        coLeaderId: canAssignLeaders ? coLeaderId || null : undefined,
        additionalLeaderIds: canAssignLeaders ? extraLeaders.filter(id=>id!==leaderId&&id!==coLeaderId) : undefined,
        networkId: canAssignLeaders ? textValue(fields, "networkId") || null : undefined,
        capacity: Number(fields.get("capacity")),
      },
    });
    if (result) onClose();
  }

  return (
    <TrackedForm className="space-y-4" onSubmit={save}>
      <fieldset disabled={manager.busy} className="grid gap-4 sm:grid-cols-2">
        <ManagementInput label="Nome da célula" name="name" defaultValue={cell?.name} required />
        <ManagementInput label="Bairro" name="neighborhood" defaultValue={cell?.neighborhood} required />
        <ManagementInput label="CEP (opcional)" name="postalCode" defaultValue={cell?.postalCode} placeholder="8 dígitos" />
        <ManagementInput label="Dia e horário" name="schedule" defaultValue={cell?.schedule} placeholder="Ex. Quarta-feira, 19h30" />
        <ManagementInput label="Capacidade" name="capacity" type="number" min={1} max={100_000} step={1} defaultValue={cell?.capacity ?? 15} required />
        {canAssignLeaders && (<>
          <ManagementField label="Rede">
            <ManagementSelect name="networkId" defaultValue={cell?.networkId ?? ""} required={!canManageNetworks}>
              <option value="">Sem rede</option>
              {assignableNetworks.map((network) => <option key={network.id} value={network.id}>{network.name}</option>)}
            </ManagementSelect>
          </ManagementField>
          <ManagementField label="Primeira conta líder">
            <ManagementSelect name="leaderId" value={leaderId} onChange={(event) => setLeaderId(event.target.value)}>
              <option value="">Sem líder designado</option>
              {eligibleLeaders.filter((leader) => leader.id !== coLeaderId).map((leader) => <option key={leader.id} value={leader.id}>{leader.name}{leader.email ? ` · ${leader.email}` : ""}</option>)}
            </ManagementSelect>
          </ManagementField>
          <ManagementField label="Segunda conta líder (opcional)">
            <ManagementSelect name="coLeaderId" value={coLeaderId} onChange={(event) => setCoLeaderId(event.target.value)}>
              <option value="">Sem segunda liderança</option>
              {eligibleLeaders.filter((leader) => leader.id !== leaderId).map((leader) => <option key={leader.id} value={leader.id}>{leader.name}{leader.email ? ` · ${leader.email}` : ""}</option>)}
            </ManagementSelect>
          </ManagementField>
          <fieldset className="space-y-2 sm:col-span-2"><legend className="text-sm font-medium">Outras lideranças (opcional)</legend><div className="max-h-48 overflow-y-auto rounded-lg border p-2">{eligibleLeaders.filter(person=>person.id!==leaderId&&person.id!==coLeaderId).map(person=><label key={person.id} className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={extraLeaders.includes(person.id)} onChange={e=>setExtraLeaders(ids=>e.target.checked?[...ids,person.id]:ids.filter(id=>id!==person.id))}/><span className="break-words">{person.name}</span></label>)}</div></fieldset>
          <p className="text-xs text-muted-foreground sm:col-span-2">Cada liderança usa sua própria conta e precisa ter o papel de líder de célula.</p>
        </>)}
        <ManagementField label="Foco da célula" className="sm:col-span-2">
          <Textarea name="focus" defaultValue={cell?.focus} rows={3} />
        </ManagementField>
      </fieldset>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={()=>{if(confirmDraftDiscard("[data-cell-editor]"))onClose();}} disabled={manager.busy}>Cancelar</Button>
        <Button disabled={manager.busy}>Salvar célula</Button>
      </div>
    </TrackedForm>
  );
}

function CellParticipants({ manager, cell, canLinkUnassigned, managedCellIds }: Pick<CellEditorProps, "manager" | "managedCellIds"> & { canLinkUnassigned: boolean } & { cell: CommunityCell }) {
  const [memberId, setMemberId] = useState("");
  const participants = manager.data.members.filter((member) => member.cellId === cell.id && !member.archived);
  const candidates = manager.data.members.filter((member) =>
    member.approved && !member.archived && member.cellId !== cell.id
    && (canLinkUnassigned || (member.cellId !== null && managedCellIds.has(member.cellId)))
  );
  const selectedParticipant = candidates.find((member) => member.id === memberId);
  const linkedFamilyCount = manager.data.family.filter((family) => family.memberId === memberId && family.linkedToCell).length;

  async function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedParticipant) return;
    if (selectedParticipant.cellId && !window.confirm(`Transferir ${selectedParticipant.name} para ${cell.name}?`)) return;
    const result = await manager.run("cell.assign", { memberId, cellId: cell.id });
    if (result) setMemberId("");
  }

  return (
    <section className="space-y-3 border-t pt-4" aria-label="Participantes">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Participantes</h3>
        <StatusBadge label={`${cell.members} membros · ${cell.familyCount} familiares`} tone="info" />
      </div>
      {participants.length === 0 && <p className="text-sm text-muted-foreground">Nenhum participante vinculado.</p>}
      {participants.length > 0 && (
        <PaginatedList items={participants} label="Participantes da célula" resetKey={cell.id}>{pageItems => <ul className="divide-y rounded-xl border px-3">
          {pageItems.map((member) => {
            const family = manager.data.family.filter((relative) => relative.memberId === member.id);
            const linked = family.filter((relative) => relative.linkedToCell).length;
            return (
              <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{member.name}</p>
                  <p className="text-xs text-muted-foreground">{linked} {linked === 1 ? "familiar na célula" : "familiares na célula"}{family.length !== linked && ` · ${family.length} cadastrados`}</p>
                </div>
                {!cell.archived && (
                  <Button type="button" size="sm" variant="outline" disabled={manager.busy} aria-label={`Desvincular ${member.name}`} onClick={() => {
                    if (window.confirm(`Desvincular ${member.name} e seus familiares de ${cell.name}?`)) {
                      void manager.run("cell.assign", { memberId: member.id, cellId: null });
                    }
                  }}>Desvincular</Button>
                )}
              </li>
            );
          })}
        </ul>}</PaginatedList>
      )}
      {!cell.archived && candidates.length > 0 && (
        <TrackedForm onSubmit={assign} className="space-y-2 rounded-xl border bg-muted/30 p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <ManagementField label={canLinkUnassigned ? "Vincular ou transferir membro" : "Transferir de outra célula"} className="min-w-0 flex-1">
              <ManagementSelect value={memberId} onChange={(event) => setMemberId(event.target.value)} disabled={manager.busy} required>
                <option value="">Selecione um membro</option>
                {candidates.map((member) => <option key={member.id} value={member.id}>{member.name}{member.cellId ? ` · ${member.cell}` : " · Sem célula"}</option>)}
              </ManagementSelect>
            </ManagementField>
            <Button disabled={manager.busy || !selectedParticipant}>{selectedParticipant?.cellId ? "Transferir" : "Vincular"}</Button>
          </div>
          {selectedParticipant && linkedFamilyCount > 0 && (
            <p className="text-xs text-muted-foreground">{linkedFamilyCount} {linkedFamilyCount === 1 ? "familiar acompanha" : "familiares acompanham"} o membro no vínculo.</p>
          )}
        </TrackedForm>
      )}
      {!canLinkUnassigned && !cell.archived && candidates.length === 0 && (
        <p className="text-sm text-muted-foreground">Novos participantes entram após a aprovação de um pedido de entrada.</p>
      )}
    </section>
  );
}

function CellEditor({ manager, cell, assignableNetworks, canAssignLeaders, canManageNetworks, managedCellIds, onClose }: CellEditorProps) {
  const [editing, setEditing] = useState(false);

  async function toggleArchive() {
    if (!cell) return;
    if (!cell.archived && !window.confirm(`Arquivar a célula ${cell.name}?`)) return;
    await manager.run("cell.archive", { id: cell.id, archived: !cell.archived });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{cell?.name ?? "Nova célula"}</DialogTitle>
        <DialogDescription>{cell ? `${cell.neighborhood} · Capacidade de ${cell.capacity} pessoas` : "Cadastre local, liderança e capacidade."}</DialogDescription>
      </DialogHeader>
      <ManagementFeedback busy={manager.busy} feedback={manager.feedback} />
      {!cell && <CellForm manager={manager} cell={cell} assignableNetworks={assignableNetworks} canAssignLeaders={canAssignLeaders} canManageNetworks={canManageNetworks} onClose={onClose} />}
      {cell && (
        <>
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              {cell.archived ? <StatusBadge label="Arquivada" /> : <StatusBadge label={`${cell.vacancies} ${cell.vacancies === 1 ? "vaga" : "vagas"}`} tone={cell.vacancies ? "success" : "warning"} />}
              {cell.leaders && <StatusBadge label={cell.leaders} tone="info" />}
              {cell.schedule && <StatusBadge label={cell.schedule} />}
            </div>
            {cell.focus && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{cell.focus}</p>}
          </div>
          {editing ? (
            <CellForm manager={manager} cell={cell} assignableNetworks={assignableNetworks} canAssignLeaders={canAssignLeaders} canManageNetworks={canManageNetworks} onClose={() => setEditing(false)} />
          ) : (
            <div className="flex flex-wrap gap-2">
              {!cell.archived && <Button type="button" variant="outline" disabled={manager.busy} onClick={() => { manager.clearFeedback(); setEditing(true); }}>Editar célula</Button>}
              <Button type="button" variant="outline" disabled={manager.busy} onClick={toggleArchive}>
                <Archive /> {cell.archived ? "Restaurar célula" : "Arquivar célula"}
              </Button>
            </div>
          )}
          <CellParticipants manager={manager} cell={cell} canLinkUnassigned={canManageNetworks} managedCellIds={managedCellIds} />
        </>
      )}
    </>
  );
}

function ExpansionForm({
  manager, request, isAdmin, onClose,
}: { manager: CommunityManagement; request?: ExpansionRequest; isAdmin: boolean; onClose: () => void }) {
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const result = await manager.run("expansion.save", {
      request: {
        id: request?.id,
        neighborhood: textValue(fields, "neighborhood"),
        postalCode: textValue(fields,"postalCode"),
        interestedPeople: Number(fields.get("interestedPeople")),
        potentialLeader: textValue(fields, "potentialLeader"),
        status: isAdmin ? textValue(fields, "status") : undefined,
      },
    });
    if (result) onClose();
  }

  return (
    <TrackedForm className="space-y-4 rounded-xl border bg-muted/30 p-4" onSubmit={save}>
      <fieldset disabled={manager.busy} className="grid gap-3 sm:grid-cols-2">
        <ManagementInput label="Bairro" name="neighborhood" defaultValue={request?.neighborhood} required />
        <ManagementInput label="Pessoas interessadas" name="interestedPeople" type="number" min={1} max={100_000} step={1} defaultValue={request?.interestedPeople ?? 1} required />
        <ManagementInput label="Possível liderança" name="potentialLeader" defaultValue={request?.potentialLeader} />
        {isAdmin && (
          <ManagementField label="Status do pedido">
            <ManagementSelect name="status" defaultValue={request?.status ?? expansionStatuses[0]}>
              {expansionStatuses.map((status) => <option key={status}>{status}</option>)}
            </ManagementSelect>
          </ManagementField>
        )}
      </fieldset>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" disabled={manager.busy} onClick={()=>{if(confirmDraftDiscard("[data-cell-editor]"))onClose();}}>Cancelar</Button>
        <Button disabled={manager.busy}>Salvar pedido</Button>
      </div>
    </TrackedForm>
  );
}

export default function CellsManagementClient({ initialData, isAdmin, memberId }: Props) {
  const manager = useCommunityManagement(initialData);
  const { data, busy, feedback, run } = manager;
  const [selectedCellId, setSelectedCellId] = useState<string | null>(null);
  const [cellFilter, setCellFilter] = useState("active");
  const [networkFilter, setNetworkFilter] = useState("all");
  const [requestFilter, setRequestFilter] = useState("pending");
  const [expansionEditor, setExpansionEditor] = useState<string | null>(null);
  const editorTrigger = useRef<HTMLElement>(null);
  const cellFilterRef = useRef<HTMLSelectElement>(null);

  const canCreateCells = data.cellLeadership?.canCreateCells ?? isAdmin;
  const canAssignLeaders = data.cellLeadership?.canAssignLeaders ?? isAdmin;
  const canManageNetworks = data.cellLeadership?.canManageNetworks ?? isAdmin;
  const assignableNetworks = (data.networks ?? []).filter((network) => canManageNetworks || (!!memberId && network.coordinatorIds.includes(memberId)));
  const managedCells = data.cells.filter((cell) => data.cellLeadership
    ? data.cellLeadership.managedCellIds.includes(cell.id)
    : isAdmin || (memberId && (cell.leaderId === memberId || cell.coLeaderId === memberId || cell.additionalLeaderIds?.includes(memberId))));
  const managedCellIds = new Set(managedCells.map((cell) => cell.id));
  const activeCells = managedCells.filter((cell) => !cell.archived);
  const visibleCells = managedCells.filter((cell) => (cellFilter === "all" || cell.archived === (cellFilter === "archived")) && (networkFilter === "all" || (networkFilter === "none" ? !cell.networkId : cell.networkId === networkFilter)));
  const currentCell = managedCells.find((cell) => cell.id === selectedCellId);
  const editedExpansion=data.expansionRequests.find(request=>request.id===expansionEditor);
  const displayEditor = selectedCellId === "new" || !!currentCell;
  const managedRequests = data.requests.filter((request) => managedCellIds.has(request.cellId));
  const pendingRequests = managedRequests.filter((request) => request.status === "pending");
  const visibleRequests = managedRequests.filter((request) => requestFilter === "all" || request.status === requestFilter);
  const totalParticipants = activeCells.reduce((count, cell) => count + cell.members + cell.familyCount, 0);
  const totalVacancies = activeCells.reduce((count, cell) => count + cell.vacancies, 0);

  function openEditor(id: string) {
    editorTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    manager.clearFeedback();
    setSelectedCellId(id);
  }

  function openExpansion(id: string) {
    manager.clearFeedback();
    setExpansionEditor(id);
  }

  return (
    <DashboardLayout
      title="Células e expansão"
      subtitle="Gerencie a ocupação das células, acompanhe os pedidos de entrada e planeje novos grupos."
      actions={[{ label: "Ver membros", href: "/portal/membros", variant: "outline" }]}
    >
      <section className="kpi-grid" aria-label="Resumo de células">
        <KpiCard title="Células ativas" value={String(activeCells.length)} helper="Grupos ativos no seu escopo." icon={House} />
        <KpiCard title="Pessoas vinculadas" value={String(totalParticipants)} helper="Membros e familiares nas células." icon={Users} />
        <KpiCard title="Vagas disponíveis" value={String(totalVacancies)} helper="Vagas nos grupos ativos." icon={MapPin} />
      </section>

      {!displayEditor && <div className="sticky top-24 z-20"><ManagementFeedback busy={busy} feedback={feedback} /></div>}
      {canManageNetworks && <CellNetworksManagement manager={manager} />}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-end justify-between gap-3 space-y-0">
          <div className="space-y-1">
            <CardTitle>Células</CardTitle>
            <CardDescription>{visibleCells.length} {visibleCells.length === 1 ? "célula disponível para gestão" : "células disponíveis para gestão"}</CardDescription>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <ManagementField label="Exibir células">
              <ManagementSelect ref={cellFilterRef} value={cellFilter} onChange={(event) => setCellFilter(event.target.value)}>
                <option value="active">Ativas</option>
                <option value="archived">Arquivadas</option>
                <option value="all">Todas</option>
              </ManagementSelect>
            </ManagementField>
            <ManagementField label="Filtrar por rede">
              <ManagementSelect value={networkFilter} onChange={(event) => setNetworkFilter(event.target.value)}>
                <option value="all">Todas as redes</option><option value="none">Sem rede</option>
                {(data.networks ?? []).map((network) => <option key={network.id} value={network.id}>{network.name}</option>)}
              </ManagementSelect>
            </ManagementField>
            {canCreateCells && (canManageNetworks || assignableNetworks.length > 0) && <Button disabled={busy} onClick={() => openEditor("new")}><Plus /> Nova célula</Button>}
          </div>
        </CardHeader>
        <CardContent><PaginatedList items={visibleCells} label="Células" resetKey={JSON.stringify([cellFilter,networkFilter])}>{pageItems => <div className="grid gap-3 sm:grid-cols-2">
          {visibleCells.length === 0 && <p className="text-sm text-muted-foreground sm:col-span-2">Nenhuma célula corresponde ao filtro.</p>}
          {pageItems.map((cell) => (
            <div key={cell.id} className="flex flex-col gap-3 rounded-xl border p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="break-words font-semibold">{cell.name}</h2>
                  <p className="text-sm text-muted-foreground">{cell.neighborhood}</p>
                </div>
                {cell.archived ? <StatusBadge label="Arquivada" /> : <StatusBadge label={`${cell.vacancies} ${cell.vacancies === 1 ? "vaga" : "vagas"}`} tone={cell.vacancies > 0 ? "success" : "warning"} />}
              </div>
              <CellNetworkBadge network={(data.networks ?? []).find((network) => network.id === cell.networkId)} name={cell.networkName} />
              <div className="space-y-1.5 text-sm text-muted-foreground">
                <p className="flex items-center gap-2"><UserRound className="size-4 shrink-0" aria-hidden="true" /> {cell.leaders || "Liderança a definir"}</p>
                <p className="flex items-center gap-2"><CalendarClock className="size-4 shrink-0" aria-hidden="true" /> {cell.schedule || "Horário a definir"}</p>
              </div>
              <div className="space-y-1.5">
                <progress
                  value={Math.min(cell.members + cell.familyCount, cell.capacity)}
                  max={cell.capacity}
                  aria-label={`Ocupação de ${cell.name}`}
                  className="block h-2 w-full overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
                />
                <p className="text-xs text-muted-foreground">{cell.members + cell.familyCount} de {cell.capacity} lugares ocupados</p>
              </div>
              <Button variant="outline" size="sm" className="mt-auto self-start" disabled={busy} aria-label={`Gerenciar célula ${cell.name}`} onClick={() => openEditor(cell.id)}>Gerenciar célula</Button>
            </div>
          ))}
        </div>}</PaginatedList></CardContent>
      </Card>

      <section className="grid items-start gap-4 xl:grid-cols-2" aria-label="Solicitações de células">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-end justify-between gap-3 space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2"><Users className="size-5 text-primary" /> Pedidos de entrada</CardTitle>
              <CardDescription>{pendingRequests.length} {pendingRequests.length === 1 ? "pedido pendente" : "pedidos pendentes"}</CardDescription>
            </div>
            <ManagementField label="Filtrar pedidos">
              <ManagementSelect value={requestFilter} onChange={(event) => setRequestFilter(event.target.value)}>
                <option value="pending">Pendentes</option>
                <option value="all">Todos</option>
              </ManagementSelect>
            </ManagementField>
          </CardHeader>
          <CardContent className="space-y-3">
            {visibleRequests.length === 0 && <p className="text-sm text-muted-foreground">Nenhum pedido corresponde ao filtro.</p>}
            <PaginatedList items={visibleRequests} label="Pedidos de entrada" resetKey={requestFilter}>{pageItems => <>{pageItems.map((request) => (
              <div key={request.id} className="space-y-3 rounded-xl border p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{request.memberName}</p>
                    <p className="text-sm text-muted-foreground">{request.cellName}</p>
                    <time className="text-xs text-muted-foreground" dateTime={request.createdAt}>{formatManagementDate(request.createdAt)}</time>
                  </div>
                  <StatusBadge label={requestStatuses[request.status]} tone={request.status === "pending" ? "warning" : request.status === "approved" ? "success" : "neutral"} />
                </div>
                {request.status === "pending" && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" disabled={busy} aria-label={`Aprovar pedido de ${request.memberName}`} onClick={() => run("cell.review", { id: request.id, approved: true })}>Aprovar</Button>
                    <Button size="sm" variant="outline" disabled={busy} aria-label={`Recusar pedido de ${request.memberName}`} onClick={() => run("cell.review", { id: request.id, approved: false })}>Recusar</Button>
                  </div>
                )}
              </div>
            ))}</>}</PaginatedList>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2"><Network className="size-5 text-primary" /> Pedidos de expansão</CardTitle>
              <CardDescription>Acompanhe a demanda por novas células.</CardDescription>
            </div>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => openExpansion("new")}><Plus /> Novo pedido</Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {expansionEditor === "new" && <ExpansionForm manager={manager} isAdmin={isAdmin} onClose={() => setExpansionEditor(null)} />}
            {isAdmin && editedExpansion && <ExpansionForm key={editedExpansion.id} manager={manager} request={editedExpansion} isAdmin={isAdmin} onClose={()=>setExpansionEditor(null)}/>}
            {!data.expansionRequests.length && expansionEditor !== "new" && <p className="text-sm text-muted-foreground">Nenhum pedido de expansão cadastrado.</p>}
            <PaginatedList items={data.expansionRequests} label="Pedidos de expansão">{pageItems => <>{pageItems.map((request) => (
              <div key={request.id} className="space-y-2">
                <div className="space-y-2 rounded-xl border p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{request.neighborhood}</p>
                      <p className="text-sm text-muted-foreground">{request.interestedPeople} {request.interestedPeople === 1 ? "pessoa interessada" : "pessoas interessadas"}</p>
                    </div>
                    <StatusBadge label={request.status} tone="info" />
                  </div>
                  {request.potentialLeader && <p className="text-xs text-muted-foreground">Possível liderança · {request.potentialLeader}</p>}
                  {isAdmin && expansionEditor !== request.id && (
                    <Button size="sm" variant="outline" disabled={busy} aria-label={`Editar pedido de expansão para ${request.neighborhood}`} onClick={() => openExpansion(request.id)}>Editar pedido</Button>
                  )}
                </div>
              </div>
            ))}</>}</PaginatedList>
          </CardContent>
        </Card>
      </section>

      <Dialog open={displayEditor} onOpenChange={(open) => { if (!open && !busy && confirmDraftDiscard("[data-cell-editor]")) setSelectedCellId(null); }}>
        {displayEditor && (
          <DialogContent data-cell-editor className="max-h-[90dvh] w-[calc(100%_-_1rem)] overflow-auto sm:max-w-2xl" onCloseAutoFocus={(event) => {
            event.preventDefault();
            (editorTrigger.current?.isConnected ? editorTrigger.current : cellFilterRef.current)?.focus();
          }}>
            <CellEditor
              key={selectedCellId}
              manager={manager}
              cell={currentCell}
              assignableNetworks={assignableNetworks}
              canAssignLeaders={canAssignLeaders && (!currentCell || canManageNetworks || assignableNetworks.some((network) => network.id === currentCell.networkId))}
              canManageNetworks={canManageNetworks}
              managedCellIds={managedCellIds}
              onClose={() => setSelectedCellId(null)}
            />
          </DialogContent>
        )}
      </Dialog>
    </DashboardLayout>
  );
}
