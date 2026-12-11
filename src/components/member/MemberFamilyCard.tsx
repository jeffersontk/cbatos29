import TrackedForm, {confirmDraftDiscard} from "@/components/common/TrackedForm";
import { useEffect, useRef, useState, type FormEvent } from "react";

import StatusBadge from "@/components/dashboard/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CommunityFamily } from "@/lib/community/types";

import { MemberPortalFeedback, type PortalFeedback } from "./MemberPortalFeedback";

export default function MemberFamilyCard({
  family, memberId, cellName, busy, saving, feedback, save, remove,
}: {
  family: CommunityFamily[];
  memberId: string;
  cellName?: string;
  busy: boolean;
  saving: boolean;
  feedback?: PortalFeedback;
  save: (family: Partial<CommunityFamily>) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
}) {
  const [editingId, setEditingId] = useState<string>();
  const nameInput = useRef<HTMLInputElement>(null);
  const editingFamily = family.find((person) => person.id === editingId);

  useEffect(() => {
    if (editingId) nameInput.current?.focus();
  }, [editingId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const saved = await save({
      id: editingFamily?.id,
      memberId,
      name: String(data.get("name") ?? "").trim(),
      relationship: String(data.get("relationship") ?? "").trim(),
      birthday: String(data.get("birthday") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim(),
      linkedToCell: Boolean(cellName && data.get("linkedToCell")),
    });

    if (saved) {
      form.reset();
      form.dispatchEvent(new Event("draft-saved"));
      setEditingId(undefined);
    }
  }

  async function handleRemove(person: CommunityFamily) {
    if (window.confirm(`Remover ${person.name} da sua lista de familiares?`)) {
      const removed = await remove(person.id);
      if (removed && editingId === person.id) setEditingId(undefined);
    }
  }

  return (
    <Card data-family-card className="border-border/70">
      <CardHeader>
        <CardTitle className="text-xl">Minha família</CardTitle>
        <CardDescription>Familiares vinculados ocupam vagas na sua célula.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {family.length ? (
          <ul className="grid gap-3">
            {family.map((person) => (
              <li key={person.id} className="rounded-2xl border border-border/70 bg-background p-4">
                <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{person.name}</p>
                    <p className="text-sm text-muted-foreground">{person.relationship}</p>
                  </div>
                  <StatusBadge label={cellName && person.linkedToCell ? "Na célula" : "Sem vínculo"} tone="info" />
                </div>
                {person.phone && <p className="text-sm text-muted-foreground">{person.phone}</p>}
                {person.birthday && <p className="text-sm text-muted-foreground">Aniversário em {person.birthday}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => {if(confirmDraftDiscard("[data-family-card]"))setEditingId(person.id);}} aria-label={`Editar ${person.name}`}>
                    Editar
                  </Button>
                  <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void handleRemove(person)} aria-label={`Remover ${person.name}`}>
                    Remover
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">Nenhum familiar cadastrado.</p>
        )}
        <MemberPortalFeedback feedback={feedback} />
        <TrackedForm key={editingFamily?.id ?? "new"} onSubmit={handleSubmit} className="rounded-2xl border border-border/70 bg-muted/30 p-4">
          <fieldset disabled={busy} className="space-y-4">
            <legend className="text-sm font-semibold">{editingFamily ? "Editar familiar" : "Novo familiar"}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="family-name">Nome completo</Label>
                <Input id="family-name" name="name" ref={nameInput} defaultValue={editingFamily?.name} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="family-relationship">Parentesco</Label>
                <Input id="family-relationship" name="relationship" defaultValue={editingFamily?.relationship} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="family-birthday">Aniversário</Label>
                <Input id="family-birthday" name="birthday" defaultValue={editingFamily?.birthday} placeholder="Ex. 12 de abril" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="family-phone">Telefone</Label>
                <Input id="family-phone" name="phone" type="tel" defaultValue={editingFamily?.phone} required />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" name="linkedToCell" disabled={!cellName} defaultChecked={Boolean(cellName && editingFamily?.linkedToCell)} />
              Vincular a {cellName || "minha célula"}
            </label>
            {!cellName && <p className="text-sm text-muted-foreground">Entre em uma célula para vincular familiares.</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy}>{saving ? "Salvando…" : editingFamily ? "Salvar familiar" : "Adicionar familiar"}</Button>
              {editingFamily && <Button type="button" variant="outline" onClick={() => {if(confirmDraftDiscard("[data-family-card]"))setEditingId(undefined);}}>Cancelar edição</Button>}
            </div>
          </fieldset>
        </TrackedForm>
      </CardContent>
    </Card>
  );
}
