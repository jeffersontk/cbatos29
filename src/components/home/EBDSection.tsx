import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicActivitySnapshot } from "@/lib/server/activities";

export default function EBDSection() {
  const classes = getPublicActivitySnapshot().classes.filter(item => !item.archived).slice(0, 4);
  return <section id="ebd" className="bg-muted/30 py-24"><div className="container mx-auto px-4">
    <div className="mx-auto mb-12 max-w-3xl text-center"><div className="mb-4 inline-flex rounded-2xl bg-primary-light p-3"><BookOpen className="h-8 w-8 text-primary" /></div><h2 className="mb-4 text-primary">Escola Bíblica Dominical</h2><p className="text-lg text-muted-foreground">Aprenda em comunidade. Consulte as turmas e faça sua matrícula no portal.</p></div>
    {!classes.length && <p className="text-center text-muted-foreground">As turmas públicas serão divulgadas aqui. Consulte também as opções no seu portal.</p>}
    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">{classes.map(item => <Card key={item.id} className="border-border/70"><CardHeader><CardTitle>{item.name}</CardTitle></CardHeader><CardContent className="space-y-3 text-sm text-muted-foreground"><p>{item.description}</p><p>{item.room}</p><p>{Math.max(0, item.capacity - item.enrolled)} vagas disponíveis</p><Button asChild className="w-full" size="sm"><Link href="/member#member-ebd">Conhecer e participar</Link></Button></CardContent></Card>)}</div>
  </div></section>;
}
