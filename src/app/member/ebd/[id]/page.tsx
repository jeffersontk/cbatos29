import { notFound, redirect } from "next/navigation";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { getActivitySnapshot } from "@/lib/server/activities";
import MemberEbdDetailsClient from "@/components/member/MemberEbdDetailsClient";

export default async function MemberEbdPage({params}: {params: Promise<{id: string}>}) {
  const {id} = await params;
  const session = await getAuthSession();
  if (!session?.memberId) redirect(`/login?next=${encodeURIComponent(`/member/ebd/${id}`)}`);
  const data = getActivitySnapshot(await getAuthToken(), "member");
  if (!data.classes.some(item => item.id === id)) notFound();
  return <MemberEbdDetailsClient initialData={data} classId={id} />;
}
