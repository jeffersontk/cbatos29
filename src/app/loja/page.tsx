import type { Metadata } from "next";
import Link from "next/link";
import { MapPin } from "lucide-react";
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
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="mx-auto max-w-7xl space-y-7 px-4 pb-20 pt-28">
        <section className="space-y-4 rounded-[28px] bg-primary px-6 py-8 text-primary-foreground shadow-strong sm:px-9">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Loja e eventos</h1>
          <p className="max-w-2xl text-primary-foreground/90">Encomende produtos, peça itens em estoque e reserve ingressos para os eventos da igreja.</p>
          <div className="flex flex-wrap items-center gap-3">
            <p className="inline-flex items-center gap-2 text-sm font-medium"><MapPin aria-hidden="true" className="size-4" /> {initialData.pickupLocation}</p>
            {session && <Button asChild size="sm" variant="secondary"><Link href="/member#member-orders">Meus pedidos e ingressos</Link></Button>}
          </div>
        </section>
        <StorefrontClient initialData={initialData} initialTime={asOf}
          contact={session ? { name: session.name, email: session.email } : undefined} />
      </main>
      <Footer />
    </div>
  );
}
