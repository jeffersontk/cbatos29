import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { MinistryRecord } from "@/lib/activities/types";
import { ActivityField, type ActivityManager } from "./ActivityControls";

export default function MinistryRolesPanel({ ministry, canManage, busy, run }: {
  ministry: MinistryRecord; canManage: boolean; busy: boolean; run: ActivityManager["run"];
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(ministry.openRoles.join("\n"));
  const [error, setError] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const roles = draft.split(/\r?\n/).map((role) => role.trim()).filter(Boolean);
    try {
      if (await run("ministry.roles.save", { id: ministry.id, roles })) setEditing(false);
      else setError("Não foi possível salvar as funções. Seu rascunho foi mantido; confira a mensagem e tente novamente.");
    } catch {
      setError("Não foi possível salvar as funções. Seu rascunho foi mantido; tente novamente.");
    }
  }
  return <Card className="border-border/70">
    <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between sm:space-y-0">
      <div className="space-y-2"><CardTitle className="text-xl">Funções do ministério</CardTitle><CardDescription>Funções disponíveis para selecionar nas escalas. Escalas anteriores mantêm seu histórico.</CardDescription></div>
      {canManage && !editing && <Button type="button" size="sm" disabled={busy} onClick={() => { setDraft(ministry.openRoles.join("\n")); setError(""); setEditing(true); }}>Editar funções</Button>}
    </CardHeader>
    <CardContent className="space-y-4">
      {canManage && editing ? <form onSubmit={save}>
        <fieldset disabled={busy} className="space-y-3">
          <ActivityField label="Funções (uma por linha)"><Textarea name="roles" value={draft} onChange={(event) => setDraft(event.target.value)} rows={5} placeholder={"Recepção\nOrganização"} /></ActivityField>
          <p className="text-sm text-muted-foreground">Adicione ou remova linhas para atualizar o catálogo. Até 50 funções.</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap gap-2"><Button type="submit">{busy ? "Processando…" : "Salvar funções"}</Button><Button type="button" variant="outline" onClick={() => setEditing(false)}>Cancelar</Button></div>
        </fieldset>
      </form> : ministry.openRoles.length ? <ul className="flex flex-wrap gap-2">{ministry.openRoles.map((role) => <li key={role} className="rounded-xl border px-3 py-2 text-sm">{role}</li>)}</ul> : <p className="text-sm text-muted-foreground">Nenhuma função cadastrada. A liderança precisa cadastrar funções antes de criar escalas.</p>}
    </CardContent>
  </Card>;
}
