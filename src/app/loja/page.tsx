import type { Metadata } from "next";
import Link from "next/link";

import Footer from "@/components/Footer";
import Navigation from "@/components/Navigation";
import StorefrontClient from "@/components/commerce/StorefrontClient";
import { Button } from "@/components/ui/button";
import { getAuthSession, getAuthToken } from "@/lib/auth/server";
import { getCommerceSnapshot, getPublicCommerceSnapshot } from "@/lib/server/commerce";
import { CommunityError } from "@/lib/server/validation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Loja e eventos | CB Atos 29",
  description: "Faça pedidos para retirada na igreja e reserve ingressos para os eventos da CB Atos 29.",
};

async function loadStorefront() {
  let session = await getAuthSession();
  let catalog;
  if (session) {
    try {
      catalog = getCommerceSnapshot(await getAuthToken(), "member");
    } catch (error) {
      if (!(error instanceof CommunityError) || error.status !== 401) throw error;
      session = null;
    }
  }
  catalog ??= getPublicCommerceSnapshot();
  const initialData = { ...catalog, orders: [], tickets: [], enterprises: [], ownEnterprises: [], people: [] };
  return { initialData, session, asOf: Date.now() };
}

export default async function StorefrontPage() {
  const { initialData, session, asOf } = await loadStorefront();

  return (
    <div className="glass-app-background min-h-screen">
      <Navigation />
      <main className="mx-auto max-w-7xl space-y-7 px-4 pb-20 pt-28">
        <section className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2"><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Loja e eventos</h1><p className="max-w-2xl text-sm text-muted-foreground">Encomende produtos, peça itens em estoque e reserve ingressos para os eventos da igreja.</p></div>
          {session && <Button asChild size="sm" variant="outline"><Link href="/member#member-orders">Meus pedidos e ingressos</Link></Button>}
        </section>
        <StorefrontClient initialData={initialData} initialTime={asOf}
          contact={session ? { name: session.name, email: session.email } : undefined} />
      </main>
      <Footer />
    </div>
  );
}
