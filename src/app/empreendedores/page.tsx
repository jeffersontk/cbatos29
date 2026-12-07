import Link from "next/link";
import { redirect } from "next/navigation";

import Footer from "@/components/Footer";
import Navigation from "@/components/Navigation";
import EntrepreneurShowcaseClient from "@/components/commerce/EntrepreneurShowcaseClient";
import { Button } from "@/components/ui/button";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { getCommerceSnapshot } from "@/lib/server/commerce";

export const dynamic = "force-dynamic";

export default async function EntrepreneurPage() {
  const session = await getAuthSession();
  if (!session?.memberId) redirect("/login?next=/empreendedores");

  const data = getCommerceSnapshot(await getAuthToken(), "member");
  return (
    <div className="glass-app-background min-h-screen">
      <Navigation />
      <main className="mx-auto max-w-7xl space-y-8 px-4 pb-20 pt-28">
        <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-semibold">Empreendedores da igreja</h1>{data.viewer?.churchMember && <Button asChild variant="outline"><Link href="/empreendedores/meus-negocios">{data.viewer?.entrepreneurVerified ? "Meus negócios" : "Sou empreendedor"}</Link></Button>}</div>
        <EntrepreneurShowcaseClient initialData={data} />
      </main>
      <Footer />
    </div>
  );
}
