import {redirect} from "next/navigation";
import CalendarClient from "@/components/activities/CalendarClient";
import {getAuthSession,getAuthToken} from "@/lib/auth/server";
import {getActivitySnapshot} from "@/lib/server/activities";
import {calendarDateRange} from "@/lib/activities/dates";
export default async function Page(){const session=await getAuthSession();if(!session?.memberId)redirect("/login?next=/portal/agenda");const range=calendarDateRange();const data=getActivitySnapshot(await getAuthToken(),"member",range);return <div className="min-w-0 space-y-5"><h1 className="text-2xl font-semibold">Minha agenda</h1><p className="text-muted-foreground">Compromissos e atividades visíveis para sua conta.</p><CalendarClient initialData={data} initialRange={range} memberView/></div>;}
