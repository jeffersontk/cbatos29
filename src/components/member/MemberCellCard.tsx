"use client";

import Link from "next/link";
import {useQueryState} from "@/hooks/useQueryState";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import PaginatedList from "@/components/common/PaginatedList";
import { Input } from "@/components/ui/input";
﻿import StatusBadge from "@/components/dashboard/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { CellJoinRequest, CommunityCell } from "@/lib/community/types";

import { MemberPortalFeedback, type PortalFeedback } from "./MemberPortalFeedback";

const requestStatuses = {
  pending: { label: "Pendente", tone: "warning" },
  approved: { label: "Aprovada", tone: "success" },
  rejected: { label: "Recusada", tone: "neutral" },
} as const;

const requestDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export default function MemberCellCard({
  currentCell, cells, requests, participants = [], canManageOwnCells = false, approved, requestedSeats, busy, sending, feedback, requestCell,
}: {
  participants?: { id: string; name: string; cellId: string; isLeader: boolean }[];
  canManageOwnCells?: boolean;
  currentCell?: CommunityCell;
  cells: CommunityCell[];
  requests: CellJoinRequest[];
  approved: boolean;
  requestedSeats: number;
  busy: boolean;
  sending: boolean;
  feedback?: PortalFeedback;
  requestCell: (cellId: string) => Promise<boolean>;
}) {
  const [selectedCellId]=useQueryState("cell");
  const [transferOpen, setTransferOpen] = useState(false);
  const [neighborhood, setNeighborhood] = useState("");
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const pendingRequest = requests.find((request) => request.status === "pending");
  const availableCells = cells.filter((cell) => cell.id !== currentCell?.id);

  const filteredCells = availableCells.filter(cell => normalize(neighborhood).split(/\s+/).filter(Boolean).every(term => normalize([cell.name,cell.neighborhood,cell.leaders].join(" ")).includes(term)));

  filteredCells.sort((a,b)=>Number(b.id===selectedCellId)-Number(a.id===selectedCellId));
  function cellSearch() { return (
        <section className="space-y-3" aria-labelledby="available-cell-title">
          <h3 id="available-cell-title" className="text-sm font-semibold">Encontrar uma célula</h3>
          <div className="max-w-xl space-y-2">
            <label htmlFor="cell-neighborhood-search" className="text-sm font-medium">Buscar por nome, bairro ou liderança</label>
            <div className="flex gap-2"><Input id="cell-neighborhood-search" type="search" placeholder="Digite o bairro" value={neighborhood} onChange={event => setNeighborhood(event.target.value)} />{neighborhood && <Button type="button" variant="outline" onClick={() => setNeighborhood("")}>Limpar</Button>}</div>
            <p role="status" className="text-xs text-muted-foreground">{filteredCells.length} {filteredCells.length === 1 ? "célula encontrada" : "células encontradas"}</p>
          </div>
          <MemberPortalFeedback feedback={feedback} />
          {sending && <p role="status" className="text-sm text-muted-foreground">Enviando solicitação…</p>}
          {filteredCells.length ? (
            <PaginatedList items={filteredCells} label="Células disponíveis" resetKey={neighborhood} alwaysShow>{pageCells => (
            <ul className="grid items-stretch gap-3 md:grid-cols-2">
              {pageCells.map((cell) => {
                const vacancies = Math.max(0, cell.vacancies);
                let unavailableReason: string | undefined;

                if (pendingRequest?.cellId === cell.id) unavailableReason = "Solicitação pendente";
                else if (!approved) unavailableReason = "Solicitações indisponíveis para este cadastro";
                else if (vacancies <= 0) unavailableReason = "Célula lotada";
                else if (vacancies < requestedSeats) unavailableReason = "Vagas insuficientes para a família";
                else if (pendingRequest) unavailableReason = "Aguarde a solicitação atual";

                return (
                  <li key={cell.id} id={cell.id} data-selected={cell.id===selectedCellId} className="data-[selected=true]:ring-2 data-[selected=true]:ring-primary rounded-2xl border border-border/70 bg-background p-4">
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words font-semibold">{cell.name}</p>
                        <p className="text-sm text-muted-foreground">{cell.neighborhood}</p>
                      </div>
                    <Button
                      type="button"
                      variant="outline"
                      className="max-w-[50%] shrink-0 whitespace-normal text-xs sm:text-sm"
                      disabled={busy || Boolean(unavailableReason)}
                      aria-label={unavailableReason ? undefined : `Solicitar vínculo com ${cell.name}`}
                      onClick={async () => { if (await requestCell(cell.id)) setTransferOpen(false); }}
                    >
                      {unavailableReason ?? "Solicitar vínculo"}
                    </Button>
                    </div>
                    <p className="break-words text-sm text-muted-foreground">{cell.leaders}</p>
                    <p className="text-sm text-muted-foreground">{cell.schedule}</p>
                    {cell.focus && <p className="text-sm text-muted-foreground">{cell.focus}</p>}

                  </li>
                );
              })}
            </ul>
            )}</PaginatedList>
          ) : (
            <p className="text-sm text-muted-foreground">{neighborhood ? "Nenhuma célula encontrada nesse bairro. Tente outro bairro ou limpe a busca." : "Nenhuma outra célula está disponível no momento."}</p>
          )}
        </section>
  ); }

  return (
    <Card className="border-border/70">
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0">
        <div className="space-y-2">
        <CardTitle className="text-xl">Minha célula</CardTitle>
        <CardDescription>A liderança revisa os pedidos de entrada e transferência.</CardDescription>
        </div>
        {currentCell && <Button type="button" variant="outline" className="self-start shrink-0" disabled={busy || !approved || Boolean(pendingRequest)} onClick={() => {setNeighborhood(""); setTransferOpen(true);}}>Solicitar transferência</Button>}
      </CardHeader>
      <CardContent className="space-y-6">{selectedCellId&&currentCell&&selectedCellId!==currentCell.id&&<Button variant="outline" onClick={()=>setTransferOpen(true)}>Ver célula selecionada</Button>}
        <section className="space-y-2" aria-labelledby="current-cell-title">
          <h3 id="current-cell-title" className="text-sm font-semibold">Vínculo atual</h3>
          {currentCell ? (
            <div className="min-w-0 rounded-2xl border border-border/70 bg-background p-4">
              <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{currentCell.name}</p>
                  <p className="text-sm text-muted-foreground">{currentCell.neighborhood}</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">{currentCell.leaders}</p>
              <p className="text-sm text-muted-foreground">{currentCell.schedule}</p>
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">Você ainda não tem uma célula vinculada.</p>
          )}
        </section>

        {currentCell && <section className="space-y-2" aria-label="Integrantes da minha célula">
          <h3 className="text-sm font-semibold">Integrantes da minha célula</h3>
          <PaginatedList items={participants.filter(person => person.cellId === currentCell.id)} label="Integrantes da minha célula" resetKey={currentCell.id} alwaysShow>{people => <ul className="space-y-2">{people.map(person => <li key={person.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm"><span>{person.name}</span>{person.isLeader && <StatusBadge label="Liderança" tone="info" />}</li>)}</ul>}</PaginatedList>
        </section>}
        {canManageOwnCells && <Button asChild variant="outline"><Link href="/portal/celulas/gestao">Gerenciar minhas células</Link></Button>}
        {requests.length > 0 && (
          <section className="space-y-2" aria-labelledby="cell-request-history">
            <h3 id="cell-request-history" className="text-sm font-semibold">Minhas solicitações</h3>
            <ul className="space-y-2">
              {requests.map((request) => (
                <li key={request.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium">{request.cellName}</p>
                    {Number.isFinite(Date.parse(request.createdAt)) && (
                      <time dateTime={request.createdAt} className="text-xs text-muted-foreground">{requestDate.format(new Date(request.createdAt))}</time>
                    )}
                  </div>
                  <StatusBadge {...requestStatuses[request.status]} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <MemberPortalFeedback feedback={currentCell ? feedback : undefined} />
        {currentCell ? <>
          {pendingRequest && <p className="text-sm text-muted-foreground">Aguarde a resposta da liderança à solicitação atual. Seu vínculo permanece na célula acima.</p>}
          <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
            <DialogContent className="max-w-4xl">
              <DialogHeader><DialogTitle>Solicitar transferência de célula</DialogTitle><DialogDescription>Escolha a célula desejada. Seu vínculo atual permanece até a aprovação da liderança.</DialogDescription></DialogHeader>
              {cellSearch()}
            </DialogContent>
          </Dialog>
        </> : cellSearch()}

      </CardContent>
    </Card>
  );
}
