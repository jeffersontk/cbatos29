import Link from "next/link";
import { redirect } from "next/navigation";

import Footer from "@/components/Footer";
import Navigation from "@/components/Navigation";
import EntrepreneurPortalClient from "@/components/commerce/EntrepreneurPortalClient";
import { Button } from "@/components/ui/button";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { getCommerceSnapshot } from "@/lib/server/commerce";

export const dynamic = "force-dynamic";

export default async function EntrepreneurPage() {
  const session = await getAuthSession();
  if (!session?.memberId) redirect("/login?next=/empreendedores");

  const data = getCommerceSnapshot(await getAuthToken(), "member");
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="mx-auto max-w-7xl space-y-8 px-4 pb-20 pt-28">
        <header className="flex flex-wrap items-end justify-between gap-5 rounded-[28px] bg-primary px-6 py-8 text-primary-foreground shadow-strong">
          <div className="space-y-3">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Empreendedores da igreja</h1>
            <p className="max-w-2xl text-primary-foreground/90">Encontre produtos e serviços de empreendedores da comunidade.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" asChild><Link href="#meus-negocios">Meus negócios</Link></Button>
            <Button variant="secondary" asChild><Link href="/member">Meu portal</Link></Button>
          </div>
        </header>
        <EntrepreneurPortalClient initialData={data} />
      </main>
      <Footer />
    </div>
  );
}
