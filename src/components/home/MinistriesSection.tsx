import Link from "next/link";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicActivitySnapshot } from "@/lib/server/activities";

export default function MinistriesSection() {
  const ministries = getPublicActivitySnapshot().ministries.filter(item => !item.archived).slice(0, 4);
  return <section id="ministerios" className="bg-background py-24"><div className="container mx-auto px-4">
    <div className="mx-auto mb-12 max-w-3xl text-center"><div className="mb-4 inline-flex rounded-2xl bg-primary-light p-3"><Heart className="h-8 w-8 text-primary" /></div><h2 className="mb-4 text-primary">Faça parte do Reino</h2><p className="text-lg text-muted-foreground">Compartilhe seus dons e encontre uma oportunidade para servir.</p></div>
    {!ministries.length && <p className="text-center text-muted-foreground">Os ministérios serão apresentados aqui quando a liderança concluir seus cadastros.</p>}
    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">{ministries.map(item => <Card key={item.id} className="border-border/70"><CardHeader><CardTitle>{item.name}</CardTitle></CardHeader><CardContent className="space-y-3 text-sm text-muted-foreground"><p>{item.description}</p><p>{item.openRoles.join(" · ")}</p><Button asChild className="w-full" size="sm"><Link href="/member#member-ministries">Quero servir</Link></Button></CardContent></Card>)}</div>
  </div></section>;
}
