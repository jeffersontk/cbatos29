"use client";
import TrackedForm,{confirmDraftDiscard} from "@/components/common/TrackedForm";

import { useState, type FormEvent } from "react";

import { CommerceField, CommerceInput, CommerceSelect } from "@/components/commerce/CommerceControls";
import { businessTelephone, businessUrl } from "@/components/commerce/EnterpriseCard";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Enterprise } from "@/lib/commerce/types";

type BusinessFormFields = Pick<Enterprise, "name" | "category" | "neighborhood" | "description" | "phone" | "email" | "website" | "instagram">;
type BusinessFormValue = BusinessFormFields & { id?: string; status: "draft" | "published" };

export default function EnterpriseForm({ enterprise, busy, onSave, onCancel }: {
  enterprise?: Enterprise;
  busy: boolean;
  onSave: (enterprise: BusinessFormValue) => Promise<void>;
  onCancel: () => void;
}) {
  const [status, setStatus] = useState<BusinessFormValue["status"]>(enterprise?.status === "published" ? "published" : "draft");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: keyof BusinessFormFields) => String(data.get(key) ?? "").trim();
    const name = value("name");
    const category = value("category");
    const description = value("description");
    const phone = value("phone");
    const website = value("website");
    const instagram = value("instagram");

    if (!name) return setError("Informe o nome do negócio.");
    if (status === "published" && (!category || !description)) return setError("Informe a categoria e a descrição para publicar.");
    if (phone && !businessTelephone(phone)) return setError("Informe um telefone com DDD e de 8 a 15 dígitos.");
    if ((website && !businessUrl(website)) || (instagram && !businessUrl(instagram))) {
      return setError("Informe o endereço completo do site e do Instagram, começando com https:// ou http://.");
    }

    setError("");
    await onSave({ id: enterprise?.id, name, category, description, neighborhood: value("neighborhood"), phone, email: value("email"), website, instagram, status });
  }

  return (
    <TrackedForm data-enterprise-form onSubmit={event => void submit(event)} autoComplete="off" className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm">
      <div className="space-y-1">
        <h3 className="text-lg font-semibold">{enterprise ? `Editar ${enterprise.name}` : "Cadastrar negócio"}</h3>
        <p className="text-sm text-muted-foreground">Informe os contatos do negócio que você quer compartilhar com os membros da igreja.</p>
      </div>
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        <CommerceInput name="name" label="Nome do negócio" defaultValue={enterprise?.name} maxLength={250} required />
        <CommerceInput name="category" label="Categoria" defaultValue={enterprise?.category} maxLength={250} required={status === "published"} />
        <CommerceInput name="neighborhood" label="Bairro" defaultValue={enterprise?.neighborhood} maxLength={250} />
        <CommerceField label="Visibilidade">
          <CommerceSelect name="status" value={status} onChange={event => setStatus(event.target.value === "published" ? "published" : "draft")}>
            <option value="draft">Rascunho privado</option>
            <option value="published">Publicar na vitrine de membros</option>
          </CommerceSelect>
        </CommerceField>
        <CommerceField label="Descrição" className="sm:col-span-2">
          <Textarea name="description" defaultValue={enterprise?.description} maxLength={3000} required={status === "published"} />
        </CommerceField>
        <CommerceInput name="phone" label="Telefone" type="tel" defaultValue={enterprise?.phone} maxLength={40} />
        <CommerceInput name="email" label="E-mail do negócio" type="email" defaultValue={enterprise?.email} maxLength={254} />
        <CommerceInput name="website" label="Site" type="url" placeholder="https://" defaultValue={enterprise?.website} maxLength={2048} />
        <CommerceInput name="instagram" label="Link do Instagram" type="url" placeholder="https://instagram.com/" defaultValue={enterprise?.instagram} maxLength={2048} />
      </fieldset>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>{status === "published" ? "Publicar negócio" : "Salvar rascunho"}</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={()=>{if(confirmDraftDiscard("main"))onCancel();}}>Cancelar</Button>
      </div>
    </TrackedForm>
  );
}
