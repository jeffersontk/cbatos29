import { formatActivityDate } from "@/lib/activities/dates";
import type { OrderReceipt as Receipt, StoreOrder } from "@/lib/commerce/types";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/commerce/money";

export const orderStatusLabels: Record<StoreOrder["status"], string> = {
  requested: "Pedido recebido",
  confirmed: "Pedido confirmado",
  preparing: "Pedido em preparação",
  ready: "Pedido pronto para retirada",
  collected: "Pedido retirado",
  cancelled: "Pedido cancelado",
};

const itemModes = {
  stock: "Em estoque",
  preorder: "Encomenda",
  ticket: "Ingresso",
};

const ticketStatuses = {
  reserved: "Aguardando confirmação",
  confirmed: "Ingresso confirmado",
  cancelled: "Ingresso cancelado",
};

export function OrderItems({ items }: { items: StoreOrder["items"] }) {
  return (
    <ul className="divide-y divide-border rounded-xl border bg-background">
      {items.map((item) => (
        <li key={item.id} className="p-4">
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
            <p className="font-medium">{item.name}</p>
            <p className="text-sm tabular-nums">{formatMoney(item.quantity * item.unitPriceCents)}</p>
          </div>
          <p className="text-sm text-muted-foreground">{itemModes[item.mode]} · {item.quantity} × {formatMoney(item.unitPriceCents)}</p>
          {item.estimatedPickupAt && (
            <p className="mt-2 text-sm">Previsão de retirada em {formatActivityDate(item.estimatedPickupAt)}</p>
          )}
          {item.rulesSnapshot && (
            <div className="mt-2 text-sm">
              <p className="font-medium">Regras aceitas</p>
              <p className="whitespace-pre-wrap text-muted-foreground">{item.rulesSnapshot}</p>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function OrderReceipt({ order, tickets, pickupLocation }: Receipt & { pickupLocation?: string }) {
  const hasProducts = order.items.some((item) => item.kind === "product");
  const canBeCollected = order.status !== "cancelled" && order.status !== "collected";

  return (
    <article className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Pedido {order.code}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{formatActivityDate(order.createdAt)}</p>
        </div>
        <Badge variant="secondary">{orderStatusLabels[order.status]}</Badge>
      </div>
      <OrderItems items={order.items} />
      <p className="flex justify-between gap-4 font-semibold"><span>Total do pedido</span><span>{formatMoney(order.totalCents)}</span></p>
      {hasProducts && canBeCollected && (
        <section className="space-y-2 rounded-xl border bg-muted/40 p-4" aria-label="Retirada">
          <h3 className="font-semibold">Retirada na igreja</h3>
          {pickupLocation && <p className="text-sm">{pickupLocation}</p>}
          {order.pickupInstructions && order.pickupInstructions !== pickupLocation && <p className="whitespace-pre-wrap text-sm">{order.pickupInstructions}</p>}
          {order.pickupCode && <p className="text-sm">Informe o código <strong className="tracking-wider">{order.pickupCode}</strong> na retirada.</p>}
        </section>
      )}
      {tickets.length > 0 && (
        <section className="space-y-3" aria-label="Ingressos">
          <h3 className="font-semibold">Ingressos</h3>
          <ul className="space-y-2">
            {tickets.map((ticket) => (
              <li key={ticket.id} className="rounded-xl border p-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="font-semibold">{ticket.eventTitle}</p>
                  <Badge variant="outline">{ticketStatuses[ticket.status]}</Badge>
                </div>
                <p className="mt-1 text-muted-foreground">{ticket.participantName}</p>
                {ticket.status === "confirmed" && (
                  <p className="mt-2">Código do ingresso <strong className="tracking-wider">{ticket.confirmationCode}</strong></p>
                )}
                {ticket.checkedInAt && <p className="mt-1">Presença registrada em {formatActivityDate(ticket.checkedInAt)}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-sm text-muted-foreground">Este pedido não é um comprovante de pagamento. A loja não recebe pagamentos on-line.</p>
    </article>
  );
}
