import StatusBadge from "@/components/dashboard/StatusBadge";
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
  currentCell, cells, requests, approved, requestedSeats, busy, sending, feedback, requestCell,
}: {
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
  const pendingRequest = requests.find((request) => request.status === "pending");
  const availableCells = cells.filter((cell) => cell.id !== currentCell?.id);

  return (
    <Card className="border-border/70">
      <CardHeader>
        <CardTitle className="text-xl">Minha célula</CardTitle>
        <CardDescription>A liderança revisa os pedidos de entrada e transferência.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <section className="space-y-2" aria-labelledby="current-cell-title">
          <h3 id="current-cell-title" className="text-sm font-semibold">Vínculo atual</h3>
          {currentCell ? (
            <div className="rounded-2xl border border-border/70 bg-background p-4">
              <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{currentCell.name}</p>
                  <p className="text-sm text-muted-foreground">{currentCell.neighborhood}</p>
                </div>
                <StatusBadge label={`${currentCell.members + currentCell.familyCount} de ${currentCell.capacity} pessoas`} tone="info" />
              </div>
              <p className="text-sm text-muted-foreground">{currentCell.leaders}</p>
              <p className="text-sm text-muted-foreground">{currentCell.schedule}</p>
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">Você ainda não tem uma célula vinculada.</p>
          )}
        </section>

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

        <section className="space-y-3" aria-labelledby="available-cell-title">
          <h3 id="available-cell-title" className="text-sm font-semibold">Encontrar uma célula</h3>
          <MemberPortalFeedback feedback={feedback} />
          {sending && <p role="status" className="text-sm text-muted-foreground">Enviando solicitação…</p>}
          {availableCells.length ? (
            <ul className="grid gap-3">
              {availableCells.map((cell) => {
                const vacancies = Math.max(0, cell.vacancies);
                let unavailableReason: string | undefined;

                if (pendingRequest?.cellId === cell.id) unavailableReason = "Solicitação pendente";
                else if (!approved) unavailableReason = "Solicitações indisponíveis para este cadastro";
                else if (vacancies <= 0) unavailableReason = "Célula lotada";
                else if (vacancies < requestedSeats) unavailableReason = "Vagas insuficientes para a família";
                else if (pendingRequest) unavailableReason = "Aguarde a solicitação atual";

                return (
                  <li key={cell.id} className="rounded-2xl border border-border/70 bg-background p-4">
                    <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">{cell.name}</p>
                        <p className="text-sm text-muted-foreground">{cell.neighborhood}</p>
                      </div>
                      <StatusBadge label={`${vacancies} ${vacancies === 1 ? "vaga" : "vagas"}`} tone={vacancies >= requestedSeats ? "success" : "warning"} />
                    </div>
                    <p className="text-sm text-muted-foreground">{cell.leaders}</p>
                    <p className="text-sm text-muted-foreground">{cell.schedule}</p>
                    {cell.focus && <p className="text-sm text-muted-foreground">{cell.focus}</p>}
                    <Button
                      type="button"
                      variant="outline"
                      className="mt-4 whitespace-normal"
                      disabled={busy || Boolean(unavailableReason)}
                      aria-label={unavailableReason ? undefined : `Solicitar vínculo com ${cell.name}`}
                      onClick={() => void requestCell(cell.id)}
                    >
                      {unavailableReason ?? "Solicitar vínculo"}
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nenhuma outra célula está disponível no momento.</p>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
