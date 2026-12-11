import Link from "next/link";
import type {ActivitySnapshot} from "@/lib/activities/types";
import {formatActivityDate} from "@/lib/activities/dates";
export default function MemberOverview({data}:{data:ActivitySnapshot}){
 const upcoming=data.calendar.filter(item=>Date.parse(item.endAt)>(data.generatedAt??0)).slice(0,3);
 const classIds=new Set(data.enrollments.filter(item=>item.status==="active").map(item=>item.classId));
 const classes=data.classes.filter(item=>classIds.has(item.id)&&!item.archived);
 return <div className="grid items-start gap-5 lg:grid-cols-2"><section className="space-y-4 rounded-xl border bg-card p-5"><h2 className="text-xl font-semibold">Próximos compromissos</h2>{upcoming.length?<ul className="space-y-3">{upcoming.map(item=><li key={item.id} className="border-b pb-3"><p className="font-medium">{item.title}</p><p className="text-sm text-muted-foreground">{formatActivityDate(item.startAt)}</p></li>)}</ul>:<p className="text-muted-foreground">Nenhum compromisso próximo.</p>}<Link href="/member/agenda" className="inline-flex min-h-11 items-center text-primary underline">Ver minha agenda</Link></section><section className="space-y-3 rounded-xl border bg-card p-5"><h2 className="text-xl font-semibold">Minha EBD</h2>{classes.length?classes.map(item=><Link key={item.id} href={'/member/ebd/'+item.id} className="block rounded-lg border p-3">{item.name}</Link>):<p className="text-muted-foreground">Encontre uma turma para participar dos estudos.</p>}<Link href="/member/ebd" className="inline-flex min-h-11 items-center text-primary underline">Ver turmas da EBD</Link><Link href="/member/participacao" className="block text-sm text-primary underline">Acompanhar minha participação</Link></section></div>;
}
