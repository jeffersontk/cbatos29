import {redirect} from "next/navigation";
import NavigationClient from "@/components/NavigationClient";
import CalendarClient from "@/components/activities/CalendarClient";
import {getAuthSession,getAuthToken} from "@/lib/auth/server";
import {getActivitySnapshot} from "@/lib/server/activities";
import {calendarDateRange} from "@/lib/activities/dates";
export default async function Page(){const session=await getAuthSession();if(!session?.memberId)redirect("/login?next=/member/agenda");const range=calendarDateRange();const data=getActivitySnapshot(await getAuthToken(),"member",range);return <div className="glass-app-background min-h-screen"><NavigationClient session={session} position="sticky"/><main className="mx-auto max-w-7xl space-y-5 px-4 py-6"><h1 className="text-2xl font-semibold">Minha agenda</h1><p className="text-muted-foreground">Compromissos e atividades visíveis para sua conta.</p><CalendarClient initialData={data} initialRange={range} memberView/></main></div>;}
