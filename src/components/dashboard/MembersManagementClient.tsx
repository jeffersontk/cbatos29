"use client";
import FamilyLinkPicker from "@/components/member/FamilyLinkPicker";
import FamilyLinksList from "@/components/member/FamilyLinksList";

import {useQueryState} from "@/hooks/useQueryState";

import Link from "next/link";
import TrackedForm, {confirmDraftDiscard} from "@/components/common/TrackedForm";



import { useRef, useState, type ChangeEvent, type FormEvent } from "react";

import {

  Archive, Download, FileSpreadsheet, HeartHandshake, History, Mail, Search, Upload, UserPlus, Users,

} from "lucide-react";


import {

  formatManagementDate, ManagementFeedback, ManagementField, ManagementInput, ManagementSelect,

  textValue, useCommunityManagement, type CommunityManagement, type ImportReport,

} from "@/components/community/ManagementControls";

import { downloadMemberCsv, normalizeSearch, readMemberCsv } from "@/components/community/managedMemberCsv";

import DashboardLayout from "@/components/dashboard/DashboardLayout";

import DataTable from "@/components/dashboard/DataTable";

import PaginatedList from "@/components/common/PaginatedList";

import KpiCard from "@/components/dashboard/KpiCard";

import StatusBadge from "@/components/dashboard/StatusBadge";

import { Button } from "@/components/ui/button";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { Input } from "@/components/ui/input";

import { getRoleLabel, type AppUserRole } from "@/lib/auth/session";

import type { CommunityAction, CommunityFamily, CommunityMember, CommunitySnapshot } from "@/lib/community/types";

import type { FamilyConnectionStatus, MemberStatus } from "@/lib/platform/types";

import MembershipVerification from "@/components/commerce/MembershipVerification";


const statuses: MemberStatus[] = ["Ativo", "Em integracao", "Em cuidado"];

const rolesToAssign: AppUserRole[] = [

  "member_common", "ministries_general_leader", "cells_general_leader", "network_coordinator", "cell_leader", "ministry_leader", "ministry_subleader", "ebd_teacher", "store_manager", "admin",

];

const statusLabels: Record<MemberStatus, string> = {

  Ativo: "Ativo", "Em integracao": "Em integração", "Em cuidado": "Em cuidado",

};

const auditLabels: Record<CommunityAction, string> = {

  "network.save": "Salvou rede de células",

  "member.save": "Salvou cadastro",

  "member.archive": "Alterou arquivamento de cadastro",

  "member.approve": "Liberou função de gestão",

  "member.import": "Importou membros",

  "profile.save": "Atualizou perfil",

  "profile.review": "Revisou mudança de e-mail",

  "family.save": "Salvou familiar",

  "family.delete": "Excluiu familiar",
  "family.link.request": "Solicitou vínculo familiar",
  "family.link.respond": "Respondeu vínculo familiar",
  "family.link.remove": "Desvinculou familiar",

  "cell.save": "Salvou célula",

  "cell.archive": "Alterou arquivamento de célula",

  "cell.assign": "Alterou vínculo com célula",

  "cell.request": "Solicitou entrada em célula",

  "cell.review": "Revisou pedido de entrada",

  "expansion.save": "Salvou pedido de expansão",

};


type Props = { initialData: CommunitySnapshot; roles: AppUserRole[] };

type MemberEditorProps = {

  manager: CommunityManagement;

  member?: CommunityMember;

  isAdmin: boolean;

  canEdit: boolean;

  onClose: () => void;

};


function accountBadge(member: CommunityMember) {

  if (member.archived) return <StatusBadge label="Arquivado" />;

  return member.approved

    ? <StatusBadge label="Acesso ativo" tone="success" />

    : <StatusBadge label="Função de gestão pendente" tone="warning" />;

}


function FamilyEditor(props:{manager:CommunityManagement;member:CommunityMember;family?:CommunityFamily;onClose:()=>void}) {
  const [mode,setMode]=useState<"dependent"|"link"|null>(props.family?"dependent":null);
  if(mode==="dependent")return <FamilyDependentEditor {...props}/>;
  if(mode==="link")return <FamilyLinkPicker key={props.member.id} memberId={props.member.id} busy={props.manager.busy} onRequest={async(relativeId,relationship)=>{const result=await props.manager.run("family.link.request",{memberId:props.member.id,relativeId,relationship});return Boolean(result);}} onClose={props.onClose}/>;
  return <div className="space-y-3 rounded-xl border p-4"><p className="text-sm text-muted-foreground">Cadastre um familiar sem conta ou solicite um vínculo com alguém já cadastrado.</p><div className="flex flex-wrap gap-2"><Button type="button" onClick={()=>setMode("dependent")}>Familiar sem conta</Button><Button type="button" variant="outline" onClick={()=>setMode("link")}>Vincular cadastro existente</Button><Button type="button" variant="ghost" onClick={props.onClose}>Cancelar</Button></div></div>;
}

function FamilyDependentEditor({

  manager, member, family, onClose,

}: { manager: CommunityManagement; member: CommunityMember; family?: CommunityFamily; onClose: () => void }) {

  async function save(event: FormEvent<HTMLFormElement>) {

    event.preventDefault();

    const fields = new FormData(event.currentTarget);

    const result = await manager.run("family.save", {

      family: {

        id: family?.id,

        memberId: member.id,

        name: textValue(fields, "name"),

        relationship: textValue(fields, "relationship"),

        birthday: textValue(fields, "birthday"),

        status: textValue(fields, "status") as FamilyConnectionStatus,

        linkedToCell: fields.has("linkedToCell"),

      },

    });

    if (result) onClose();

  }


  return (

    <TrackedForm onSubmit={save} className="space-y-4 rounded-xl border bg-muted/30 p-4">

      <fieldset disabled={manager.busy} className="grid gap-3 sm:grid-cols-2">

        <ManagementInput label="Nome do familiar" name="name" defaultValue={family?.name} required />

        <ManagementInput label="Parentesco" name="relationship" defaultValue={family?.relationship} required />


        <ManagementInput label="Aniversário do familiar" name="birthday" defaultValue={family?.birthday} placeholder="Ex. 12 de abril" />

        <ManagementField label="Status do familiar">

          <ManagementSelect name="status" defaultValue={family?.status ?? "Ativo"}>

            <option>Ativo</option>

            <option>Em acompanhamento</option>

          </ManagementSelect>

        </ManagementField>

        <label className="flex items-center gap-2 self-end py-2 text-sm">

          <input type="checkbox" className="size-4 accent-primary" name="linkedToCell" defaultChecked={family?.linkedToCell} disabled={!member.cellId} />

          Incluir na célula do membro

        </label>

      </fieldset>

      {!member.cellId && <p className="text-xs text-muted-foreground">Vincule o membro a uma célula para incluir este familiar.</p>}

      <div className="flex flex-wrap justify-end gap-2">

        <Button type="button" size="sm" variant="outline" onClick={()=>{if(confirmDraftDiscard("[data-member-editor]"))onClose();}} disabled={manager.busy}>Cancelar</Button>

        <Button size="sm" disabled={manager.busy}>Salvar familiar</Button>

      </div>

    </TrackedForm>

  );

}


function MemberEditor({ manager, member, isAdmin, canEdit, onClose }: MemberEditorProps) {

  const [familyEditor, setFamilyEditor] = useState<string | "new" | null>(null);

  const families = manager.data.family.filter((family) => family.memberId === member?.id);

  const editable = canEdit && !member?.archived;


  async function save(event: FormEvent<HTMLFormElement>) {

    event.preventDefault();

    const fields = new FormData(event.currentTarget);

    const result = await manager.run("member.save", {

      member: {

        id: member?.id,

        name: textValue(fields, "name"),

        email: member && !isAdmin ? undefined : textValue(fields, "email"),

        phone: textValue(fields, "phone"),

        neighborhood: textValue(fields, "neighborhood"),

        status: textValue(fields, "status") as MemberStatus,

        journeyStep: textValue(fields, "journeyStep"),

        joinedAt: textValue(fields, "joinedAt"),

        birthday: textValue(fields, "birthday"),

        roles: isAdmin ? fields.getAll("roles") as AppUserRole[] : undefined,

      },

    });

    if (result) onClose();

  }


  async function toggleArchive() {

    if (!member) return;

    if (!member.archived && !window.confirm(`Arquivar o cadastro de ${member.name}?`)) return;

    await manager.run("member.archive", { id: member.id, archived: !member.archived });

  }


  async function deleteFamily(family: CommunityFamily) {

    if (!window.confirm(`Excluir ${family.name} da lista de familiares?`)) return;

    const result = await manager.run("family.delete", { id: family.id });

    if (result && familyEditor === family.id) setFamilyEditor(null);

  }


  return (

    <>

      <DialogHeader>

        <DialogTitle>{member?.name ?? "Novo membro"}</DialogTitle>

        <DialogDescription>{member ? "Cadastro, acesso e familiares." : "Preencha o cadastro para incluir o membro."}</DialogDescription>

      </DialogHeader>

      {member && (

        <div className="flex flex-wrap items-center gap-2">

          {accountBadge(member)}

          <StatusBadge label={member.cell || "Sem célula"} tone="info" />

          {member.roles.map((role) => <StatusBadge key={role} label={getRoleLabel(role)} />)}

        </div>

      )}

      <ManagementFeedback busy={manager.busy} feedback={manager.feedback} />

      {member && isAdmin && <MembershipVerification key={member.id} member={member} updated={manager.refresh} />}

      <TrackedForm onSubmit={save} className="space-y-4">

        <fieldset disabled={!editable || manager.busy} className="grid gap-4 sm:grid-cols-2">

          <ManagementInput label="Nome completo" name="name" defaultValue={member?.name} required />

          <ManagementInput label="E-mail" name="email" type="email" defaultValue={member?.email} readOnly={!!member && !isAdmin} required />

          <ManagementInput label="Telefone" name="phone" type="tel" defaultValue={member?.phone} />

          <ManagementInput label="Bairro" name="neighborhood" defaultValue={member?.neighborhood} />

          <ManagementField label="Status pastoral">

            <ManagementSelect name="status" defaultValue={member?.status ?? "Em integracao"}>

              {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}

            </ManagementSelect>

          </ManagementField>

          <ManagementInput label="Etapa da jornada" name="journeyStep" defaultValue={member?.journeyStep} />

          <ManagementInput label="Ingressou em" name="joinedAt" defaultValue={member?.joinedAt} placeholder="Ex. Novembro de 2026" />

          <ManagementInput label="Aniversário" name="birthday" defaultValue={member?.birthday} placeholder="Ex. 12 de abril" />

          <div><p className="text-sm font-medium">Matrícula na EBD</p><p className="text-sm text-muted-foreground">{member?.ebdClass||"Nenhuma matrícula ativa"}</p>{isAdmin&&<Link className="text-sm text-primary underline" href="/portal/ebd/gestao">Gerenciar matrículas</Link>}</div>

          <div><p className="text-sm font-medium">Participação em ministérios</p><p className="text-sm text-muted-foreground">{member?.ministries.join(", ")||"Nenhum vínculo ativo"}</p>{isAdmin&&<Link className="text-sm text-primary underline" href="/portal/ministerios/gestao">Gerenciar participantes</Link>}</div>

        </fieldset>

        {isAdmin && (

          <fieldset disabled={!editable || manager.busy} className="grid gap-2 rounded-xl border p-4 sm:grid-cols-2">

            <legend className="px-1 text-sm font-medium">Papéis de acesso</legend>

            {rolesToAssign.map((role) => (

              <label key={role} className="flex items-center gap-2 text-sm">

                <input type="checkbox" className="size-4 accent-primary" name="roles" value={role} defaultChecked={member ? member.roles.includes(role) : role === "member_common"} />

                {getRoleLabel(role)}

              </label>

            ))}

          </fieldset>

        )}

        <div className="flex flex-wrap items-center gap-2">

          {editable && <Button disabled={manager.busy}>Salvar cadastro</Button>}

          {member && canEdit && (

            <Button type="button" variant="outline" disabled={manager.busy} onClick={toggleArchive}>

              <Archive /> {member.archived ? "Restaurar cadastro" : "Arquivar cadastro"}

            </Button>

          )}

          {member && isAdmin && !member.approved && !member.archived && member.roles.some(role => role !== "member_common") && (

            <Button type="button" variant="secondary" disabled={manager.busy} onClick={() => manager.run("member.approve", { id: member.id })}>

              Liberar função de gestão

            </Button>

          )}

          {member && editable && (

            <Button variant="link" asChild>

              <Link href={`/auth/forgot-password?email=${encodeURIComponent(member.email)}`}>Ativar ou recuperar acesso</Link>

            </Button>

          )}

        </div>

      </TrackedForm>

      {member && (

        <section className="space-y-3 border-t pt-4" aria-label="Familiares">

          <div className="flex flex-wrap items-center justify-between gap-2">

            <h3 className="font-semibold">Familiares</h3>

            {editable && (

              <Button size="sm" variant="outline" disabled={manager.busy} onClick={() => { if(confirmDraftDiscard("[data-member-editor]")){manager.clearFeedback();setFamilyEditor("new");} }}>

                <UserPlus /> Adicionar familiar

              </Button>

            )}

          </div>

          {!families.length && <p className="text-sm text-muted-foreground">Nenhum familiar cadastrado.</p>}

          <FamilyLinksList memberId={member.id} links={manager.data.familyLinks??[]} busy={manager.busy} canRespond={false} run={async(action,payload)=>Boolean(await manager.run(action,payload))}/>
          {families.map((family) => (

            <div key={family.id} className="space-y-2">

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">

                <div>

                  <p className="font-medium">{family.name}</p>

                  <p className="text-sm text-muted-foreground">{family.relationship}</p>

                </div>

                <div className="flex flex-wrap items-center gap-2">

                  <StatusBadge label={family.status} />

                  {family.linkedToCell && <StatusBadge label="Vinculado à célula" tone="info" />}

                  {editable && (

                    <>

                      <Button size="sm" variant="outline" disabled={manager.busy} aria-label={`Editar ${family.name}`} onClick={() => { manager.clearFeedback(); if(confirmDraftDiscard("[data-member-editor]"))setFamilyEditor(family.id); }}>Editar</Button>

                      <Button size="sm" variant="ghost" className="text-destructive" disabled={manager.busy} aria-label={`Excluir ${family.name}`} onClick={() => deleteFamily(family)}>Excluir</Button>

                    </>

                  )}

                </div>

              </div>

              {editable && familyEditor === family.id && (

                <FamilyEditor manager={manager} member={member} family={family} onClose={() => setFamilyEditor(null)} />

              )}

            </div>

          ))}

          {editable && familyEditor === "new" && <FamilyEditor manager={manager} member={member} onClose={() => setFamilyEditor(null)} />}

        </section>

      )}

    </>

  );

}


export default function MembersManagementClient({ initialData, roles }: Props) {

  const manager = useCommunityManagement(initialData);

  const { data, busy, feedback, run } = manager;

  const [query,setQuery]=useQueryState("q");

  const [statusFilter,setStatusFilter]=useQueryState("status");

  const [approvalFilter,setApprovalFilter]=useQueryState("approval");

  const [archiveFilter,setArchiveFilter]=useQueryState("archive","current");

  const [selectedMemberId,setSelectedMemberId]=useQueryState("member");

  const [report, setReport] = useState<(ImportReport & { fileName: string }) | null>(null);

  const [preview,setPreview]=useState<(ReturnType<typeof readMemberCsv>&{fileName:string})|null>(null);

  const [readingFile, setReadingFile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const editorTrigger = useRef<HTMLElement>(null);


  const isAdmin = roles.includes("admin");

  const canCreate = isAdmin || roles.includes("cells_general_leader");

  const canSeeCells = isAdmin || roles.some((role) => ["cell_leader", "cells_general_leader", "network_coordinator"].includes(role));

  const currentMembers = data.members.filter((member) => !member.archived);

  const selectedMember = data.members.find((member) => member.id === selectedMemberId);

  const displayEditor = selectedMemberId === "new" || !!selectedMember;

  const canEditSelected = isAdmin || (selectedMember ? selectedMember.roles.every((role) => role === "member_common") : canCreate);

  const pendingProfiles = data.profileChanges.filter((profile) => profile.status === "pending");

  const auditTargets = new Map<string, string>([

    ...data.members.map((member): [string, string] => [member.id, member.name]),

    ...data.cells.map((cell): [string, string] => [cell.id, cell.name]),

    ...data.family.map((family): [string, string] => [family.id, family.name]),

    ...data.profileChanges.map((profile): [string, string] => [profile.id, profile.memberName]),

    ...data.requests.map((request): [string, string] => [request.id, `${request.memberName} · ${request.cellName}`]),

    ...data.expansionRequests.map((request): [string, string] => [request.id, request.neighborhood]),

  ]);

  const normalizedQuery = normalizeSearch(query);

  const filteredMembers = data.members.filter((member) =>

    (archiveFilter === "all" || member.archived === (archiveFilter === "archived"))

    && (!approvalFilter || member.approved === (approvalFilter === "approved"))

    && (!statusFilter || member.status === statusFilter)

    && (!normalizedQuery || normalizeSearch([member.name, member.email, member.neighborhood, member.cell, member.phone].join(" ")).includes(normalizedQuery))

  );


  function openEditor(id: string) {

    editorTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    manager.clearFeedback();

    setSelectedMemberId(id);

  }


  async function importFile(event: ChangeEvent<HTMLInputElement>) {

    const input = event.currentTarget;

    const file = input.files?.[0];

    input.value = "";

    if (!file) return;

    setReadingFile(true);

    manager.clearFeedback();

    setReport(null);
    setPreview(null);

    try {

      const { rows, issues } = readMemberCsv(await file.text());

      if (!rows.length) {

        setReport({ fileName: file.name, importedCount: 0, skippedCount: issues.length, issues });

        return;

      }

      setPreview({rows,issues,fileName:file.name});

    } catch (error) {

      manager.showError(error instanceof Error ? error.message : "Não foi possível ler o CSV.");

    } finally {

      setReadingFile(false);

    }

  }


  async function confirmImport(){

    if(!preview)return;

    const response=await run("member.import",{rows:preview.rows});

    if(response?.report){setReport({fileName:preview.fileName,importedCount:response.report.importedCount,skippedCount:preview.issues.length+response.report.skippedCount,issues:[...preview.issues,...response.report.issues].sort((a,b)=>a.line-b.line)});setPreview(null);}

  }


  return (

    <DashboardLayout

      title="Gestão de membros"

      subtitle="Gerencie cadastros, acompanhe a integração e mantenha os vínculos das famílias atualizados."

      actions={canSeeCells ? [{ label: "Ver células", href: "/portal/celulas/gestao", variant: "outline" }] : undefined}

    >

      <section className="kpi-grid" aria-label="Resumo de membros">

        <KpiCard title="Membros cadastrados" value={String(currentMembers.length)} helper="Cadastros atuais no seu escopo." icon={Users} />

        <KpiCard title="Funções pendentes" value={String(currentMembers.filter((member) => !member.approved && member.roles.some(role => role !== "member_common")).length)} helper="Liberação de perfis de gestão." icon={UserPlus} />

        <KpiCard title="Em cuidado" value={String(currentMembers.filter((member) => member.status === "Em cuidado").length)} helper="Pessoas em acompanhamento pastoral." icon={HeartHandshake} />

      </section>


      {!displayEditor && <div className="sticky top-24 z-20"><ManagementFeedback busy={busy || readingFile} feedback={feedback} /></div>}

      <section className="space-y-4" aria-label="Cadastro de membros">

        <Card>

          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">

            <div>

              <CardTitle>Cadastros</CardTitle>

              <CardDescription className="mt-1">{filteredMembers.length} {filteredMembers.length === 1 ? "registro" : "registros"}</CardDescription>

            </div>

            {canCreate && <Button disabled={busy || readingFile} onClick={() => openEditor("new")}><UserPlus /> Novo membro</Button>}

          </CardHeader>

          <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))]">

            <ManagementField label="Buscar membros">

              <div className="relative">

                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />

                <Input ref={searchInputRef} type="search" className="pl-9" placeholder="Nome, e-mail ou bairro" value={query} onChange={(event) => setQuery(event.target.value)} />

              </div>

            </ManagementField>

            <ManagementField label="Status pastoral">

              <ManagementSelect value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>

                <option value="">Todos os status</option>

                {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}

              </ManagementSelect>

            </ManagementField>

            <ManagementField label="Aprovação">

              <ManagementSelect value={approvalFilter} onChange={(event) => setApprovalFilter(event.target.value)}>

                <option value="">Todos</option>

                <option value="pending">Funções pendentes</option>

                <option value="approved">Acesso ativo</option>

              </ManagementSelect>

            </ManagementField>

            <ManagementField label="Arquivo">

              <ManagementSelect value={archiveFilter} onChange={(event) => setArchiveFilter(event.target.value)}>

                <option value="current">Atuais</option>

                <option value="archived">Arquivados</option>

                <option value="all">Todos os cadastros</option>

              </ManagementSelect>

            </ManagementField>

          </CardContent>

        </Card>

        <DataTable

          data={filteredMembers}

          paginationLabel="Membros"

          resetKey={JSON.stringify([query,statusFilter,approvalFilter,archiveFilter])}

          emptyMessage="Nenhum cadastro corresponde aos filtros."

          columns={[

            { header: "Membro", cell: (member) => <div><p className="font-semibold">{member.name}</p><p className="break-all text-xs text-muted-foreground">{member.email}</p></div> },

            { header: "Célula / bairro", cell: (member) => <div><p>{member.cell || "Sem célula"}</p><p className="text-xs text-muted-foreground">{member.neighborhood}</p></div> },

            { header: "Status pastoral", cell: (member) => <StatusBadge label={statusLabels[member.status]} tone={member.status === "Ativo" ? "success" : member.status === "Em cuidado" ? "warning" : "info"} /> },

            { header: "Cadastro", cell: accountBadge },

            { header: "Ações", cell: (member) => <Button size="sm" variant="outline" disabled={busy || readingFile} aria-label={`Abrir cadastro de ${member.name}`} onClick={() => openEditor(member.id)}>Abrir</Button> },

          ]}

        />

      </section>


      {canCreate && (

        <Card>

          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 space-y-0">

            <div className="space-y-2">

              <CardTitle className="flex items-center gap-2"><FileSpreadsheet className="size-5 text-primary" /> Importação por CSV</CardTitle>

              <CardDescription>Use vírgula ou ponto e vírgula como separador. Nome e e-mail são obrigatórios.</CardDescription>

            </div>

            <div className="flex flex-wrap gap-2">

              <Button variant="outline" onClick={downloadMemberCsv}><Download /> Baixar modelo</Button>

              <Button disabled={busy || readingFile} onClick={() => fileInputRef.current?.click()}><Upload /> {readingFile ? "Importando…" : "Selecionar CSV"}</Button>

              <input ref={fileInputRef} type="file" aria-label="Arquivo CSV de membros" accept=".csv,text/csv" className="hidden" onChange={importFile} />

            </div>

          </CardHeader>

          {preview&&<CardContent className="space-y-3"><h3 className="font-semibold">Conferir importação: {preview.fileName}</h3><p>{preview.rows.length} linhas válidas para importar; {preview.issues.length} aviso(s). Nada foi gravado ainda.</p><ul className="max-h-40 overflow-auto text-sm">{preview.rows.slice(0,10).map(row=><li key={row.line}>Linha {row.line}: {row.name} · {row.email}</li>)}</ul>{preview.issues.map((issue,index)=><p key={index} className="text-sm">Linha {issue.line}: {issue.message}</p>)}<p className="text-sm text-muted-foreground">Os vínculos de EBD e ministérios devem ser confirmados nos módulos correspondentes.</p><div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={()=>void confirmImport()}>Importar {preview.rows.length} membros</Button><Button variant="outline" disabled={busy} onClick={()=>setPreview(null)}>Cancelar importação</Button></div></CardContent>}

          {report && (

            <CardContent className="space-y-3" aria-live="polite">

              <div className="flex flex-wrap items-center gap-2">

                <p className="break-all font-medium">{report.fileName}</p>

                <StatusBadge label={`${report.importedCount} importados`} tone="success" />

                <StatusBadge label={`${report.skippedCount} ignorados`} tone={report.skippedCount ? "warning" : "neutral"} />

              </div>

              {report.issues.length > 0 && (

                <ul className="max-h-56 space-y-1 overflow-auto rounded-xl border bg-muted/40 p-4 text-sm">

                  {report.issues.map((issue, index) => <li key={index}>Linha {issue.line} · {issue.message}</li>)}

                </ul>

              )}

            </CardContent>

          )}

        </Card>

      )}


      <section className={isAdmin ? "grid gap-4 xl:grid-cols-2" : "grid gap-4"} aria-label="Acompanhamento administrativo">

        {isAdmin && (

          <Card>

            <CardHeader>

              <CardTitle className="flex items-center gap-2"><Mail className="size-5 text-primary" /> Mudanças de e-mail</CardTitle>

              <CardDescription>{pendingProfiles.length} {pendingProfiles.length === 1 ? "solicitação pendente" : "solicitações pendentes"}</CardDescription>

            </CardHeader>

            <CardContent className="space-y-3">

              {!data.profileChanges.length && <p className="text-sm text-muted-foreground">Nenhuma solicitação recebida.</p>}

              <PaginatedList items={[...pendingProfiles, ...data.profileChanges.filter((profile) => profile.status !== "pending")]} label="Mudanças de e-mail">{pageItems => <>{pageItems.map((profile) => (

                <div key={profile.id} className="space-y-2 rounded-xl border p-3">

                  <div className="flex flex-wrap items-start justify-between gap-2">

                    <div className="min-w-0">

                      <p className="font-medium">{profile.memberName}</p>

                      <p className="break-all text-sm text-muted-foreground">{profile.email}</p>

                    </div>

                    <StatusBadge label={profile.status === "pending" ? "Pendente" : profile.status === "approved" ? "Aprovada" : "Recusada"} tone={profile.status === "pending" ? "warning" : profile.status === "approved" ? "success" : "neutral"} />

                  </div>

                  {profile.status === "pending" && (

                    <div className="flex flex-wrap gap-2">

                      <Button size="sm" disabled={busy || readingFile} onClick={() => run("profile.review", { id: profile.id, approved: true })}>Aprovar</Button>

                      <Button size="sm" variant="outline" disabled={busy || readingFile} onClick={() => run("profile.review", { id: profile.id, approved: false })}>Recusar</Button>

                    </div>

                  )}

                </div>

              ))}</>}</PaginatedList>

            </CardContent>

          </Card>

        )}

        <Card>

          <CardHeader><CardTitle className="flex items-center gap-2"><History className="size-5 text-primary" /> Histórico de alterações</CardTitle></CardHeader>

          <CardContent>

            {!data.audit.length ? <p className="text-sm text-muted-foreground">Nenhuma alteração registrada.</p> : (

              <PaginatedList items={data.audit} label="Histórico de alterações">{pageItems => <ul className="max-h-96 divide-y overflow-auto">

                {pageItems.map((entry) => {

                  const action = auditLabels[entry.action as CommunityAction] ?? entry.action;

                  const target = entry.action === "member.import" ? `${entry.target} registros` : auditTargets.get(entry.target) ?? entry.target;

                  return (

                    <li key={entry.id} className="space-y-1 py-3 first:pt-0">

                      <p className="break-words text-sm font-medium">{action}{target && ` · ${target}`}</p>

                      <p className="text-xs text-muted-foreground">{entry.actor} · <time dateTime={entry.createdAt}>{formatManagementDate(entry.createdAt)}</time></p>

                    </li>

                  );

                })}

              </ul>}</PaginatedList>

            )}

          </CardContent>

        </Card>

      </section>


      <Dialog open={displayEditor} onOpenChange={(open) => { if (!open && !busy && confirmDraftDiscard("[data-member-editor]")) setSelectedMemberId(""); }}>

        {displayEditor && (

          <DialogContent data-member-editor className="max-h-[90dvh] w-[calc(100%_-_1rem)] overflow-auto sm:max-w-2xl" onCloseAutoFocus={(event) => {

            event.preventDefault();

            (editorTrigger.current?.isConnected ? editorTrigger.current : searchInputRef.current)?.focus();

          }}>

            <MemberEditor key={selectedMemberId} manager={manager} member={selectedMember} isAdmin={isAdmin} canEdit={canEditSelected} onClose={() => setSelectedMemberId("")} />

          </DialogContent>

        )}

      </Dialog>

    </DashboardLayout>

  );

}
