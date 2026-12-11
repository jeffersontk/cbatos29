"use client";
import TrackedForm,{confirmDraftDiscard} from "@/components/common/TrackedForm";

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { ManagementField, ManagementInput, ManagementSelect, textValue, type CommunityManagement } from "./ManagementControls";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { CellNetwork } from "@/lib/community/types";

const colors = { blue: "Azul", yellow: "Amarela", red: "Vermelha" };
const colorClasses = {
  blue: "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200",
  yellow: "border-yellow-200 bg-yellow-50 text-yellow-800 dark:border-yellow-800 dark:bg-yellow-950 dark:text-yellow-200",
  red: "border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200",
};

export function CellNetworkBadge({ network, name }: { network?: CellNetwork; name?: string }) {
  return <span className={`inline-flex w-fit rounded-full border px-2.5 py-1 text-xs font-medium ${network ? colorClasses[network.color] : "bg-muted text-muted-foreground"}`}>{network?.name ?? name ?? "Sem rede"}</span>;
}

function NetworkForm({ manager, network, onClose }: { manager: CommunityManagement; network?: CellNetwork; onClose: () => void }) {
  const [first, setFirst] = useState(network?.coordinatorIds[0] ?? "");
  const [second, setSecond] = useState(network?.coordinatorIds[1] ?? "");
  const candidates = manager.data.members.filter((member) => !member.archived && member.approved && (member.roles.includes("network_coordinator") || member.roles.includes("admin")));
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (first && first === second) { manager.showError("Selecione contas diferentes para a coordenação."); return; }
    const fields = new FormData(event.currentTarget);
    const result = await manager.run("network.save", { network: { id: network?.id, name: textValue(fields, "name"), color: textValue(fields, "color"), coordinatorIds: [first, second].filter(Boolean) } });
    if (result) onClose();
  }
  return <TrackedForm data-network-form onSubmit={save} className="space-y-4 rounded-xl border bg-muted/30 p-4">
    <fieldset disabled={manager.busy} className="grid gap-3 sm:grid-cols-2">
      <ManagementInput label="Nome da rede" name="name" defaultValue={network?.name} required />
      <ManagementField label="Cor da rede"><ManagementSelect name="color" defaultValue={network?.color ?? "blue"}>{Object.entries(colors).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</ManagementSelect></ManagementField>
      <ManagementField label="Primeira conta coordenadora"><ManagementSelect value={first} onChange={(event) => setFirst(event.target.value)}><option value="">Sem coordenação designada</option>{candidates.filter((member) => member.id !== second).map((member) => <option key={member.id} value={member.id}>{member.name} · {member.email}</option>)}</ManagementSelect></ManagementField>
      <ManagementField label="Segunda conta coordenadora (opcional)"><ManagementSelect value={second} onChange={(event) => setSecond(event.target.value)}><option value="">Sem segunda coordenação</option>{candidates.filter((member) => member.id !== first).map((member) => <option key={member.id} value={member.id}>{member.name} · {member.email}</option>)}</ManagementSelect></ManagementField>
      <p className="text-xs text-muted-foreground sm:col-span-2">Selecione até duas contas com o papel de coordenador de rede. Cada pessoa usa sua própria conta.</p>
    </fieldset>
    <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" disabled={manager.busy} onClick={()=>{if(confirmDraftDiscard("[data-networks]"))onClose();}}>Cancelar</Button><Button disabled={manager.busy}>Salvar rede</Button></div>
  </TrackedForm>;
}

export default function CellNetworksManagement({ manager }: { manager: CommunityManagement }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const networks = manager.data.networks ?? [];
  const selected = networks.find((network) => network.id === editingId);
  return <Card data-networks>
    <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0"><div className="space-y-1"><CardTitle>Redes de células</CardTitle><CardDescription>Organize as redes e suas contas coordenadoras.</CardDescription></div><Button variant="outline" disabled={manager.busy} onClick={() => { if(confirmDraftDiscard("[data-networks]")){manager.clearFeedback();setEditingId("new");} }}><Plus /> Nova rede</Button></CardHeader>
    <CardContent className="space-y-3">
      {(editingId === "new" || selected) && <NetworkForm key={editingId} manager={manager} network={selected} onClose={() => setEditingId(null)} />}
      {!networks.length && editingId !== "new" && <p className="text-sm text-muted-foreground">Nenhuma rede cadastrada.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{networks.map((network) => <div key={network.id} className="flex flex-col items-start gap-3 rounded-xl border p-3"><CellNetworkBadge network={network} /><p className="break-words text-sm text-muted-foreground">{network.coordinatorNames.join(" e ") || "Coordenação a definir"}</p><Button size="sm" variant="outline" className="mt-auto" disabled={manager.busy} aria-label={`Editar rede ${network.name}`} onClick={() => { if(confirmDraftDiscard("[data-networks]")){manager.clearFeedback();setEditingId(network.id);} }}>Editar rede</Button></div>)}</div>
    </CardContent>
  </Card>;
}
