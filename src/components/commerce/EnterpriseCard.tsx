import CatalogPhoto from "@/components/commerce/CatalogPhoto";
import type { ReactNode } from "react";
import { Globe, Instagram, Mail, MapPin, Phone } from "lucide-react";

import {Button} from "@/components/ui/button";
import StatusBadge from "@/components/dashboard/StatusBadge";
import type { Enterprise } from "@/lib/commerce/types";

const statusLabels = { draft: "Rascunho", published: "Publicado", archived: "Arquivado" };

export function businessUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.username || url.password) return undefined;
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function businessTelephone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (!/^[\d\s()+.\-]+$/.test(value) || !/^\d{8,15}$/.test(digits)) return undefined;
  return `tel:${value.startsWith("+") ? "+" : ""}${digits}`;
}

export function businessWhatsApp(value:string) {
  let digits=value.replace(/\D/g,"");
  if(!/^[\d\s()+.\-]+$/.test(value)) return undefined;
  if(!value.trim().startsWith("+")&&(digits.length===10||digits.length===11)) digits="55"+digits;
  return /^\d{8,15}$/.test(digits) ? "https://wa.me/"+digits : undefined;
}

function businessEmail(value: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value)) return undefined;
  return `mailto:${encodeURIComponent(value.toWellFormed()).replace("%40", "@")}`;
}

export default function EnterpriseCard({ enterprise, showStatus, showOwner, children }: {
  enterprise: Enterprise;
  showStatus?: boolean;
  showOwner?: boolean;
  children?: ReactNode;
}) {
  const contacts = [
    { href: businessTelephone(enterprise.phone), label: enterprise.phone, Icon: Phone },
    { href: businessEmail(enterprise.email), label: enterprise.email, Icon: Mail },
    { href: businessUrl(enterprise.website), label: "Site", Icon: Globe, external: true },
    { href: businessUrl(enterprise.instagram), label: "Instagram", Icon: Instagram, external: true },
  ].filter(contact => contact.href);

  return (
    <article className="flex h-full min-w-0 flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm">
      <CatalogPhoto src={enterprise.imageUrl} alt={enterprise.name} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          {enterprise.category && <p className="break-words text-sm font-medium text-primary">{enterprise.category}</p>}
          <h3 className="break-words text-lg font-semibold">{enterprise.name}</h3>
        </div>
        {showStatus && <StatusBadge label={statusLabels[enterprise.status]} tone={enterprise.status === "published" ? "success" : "neutral"} />}
      </div>
      {enterprise.neighborhood && <p className="flex items-start gap-2 break-words text-sm text-muted-foreground"><MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" /><span className="min-w-0">{enterprise.neighborhood}</span></p>}
      {enterprise.description && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{enterprise.description}</p>}
      {showOwner && enterprise.ownerName && <p className="break-words text-sm">Responsável · {enterprise.ownerName}</p>}
      {contacts.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-2 border-t pt-4">
          {contacts.map(({ href, label, Icon, external }) => (
            <li key={label} className="min-w-0 max-w-full">
              <a href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined} className="inline-flex items-start gap-2 break-words text-sm font-medium text-primary hover:underline focus-visible:underline">
                <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="min-w-0">{label}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {businessWhatsApp(enterprise.phone) && <Button asChild variant="outline"><a href={businessWhatsApp(enterprise.phone)} target="_blank" rel="noopener noreferrer">Falar pelo WhatsApp</a></Button>}
      {children && <div className="mt-auto pt-1">{children}</div>}
    </article>
  );
}
