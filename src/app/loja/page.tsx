import type { Metadata } from "next";

import Footer from "@/components/Footer";
import Navigation from "@/components/Navigation";
import StorefrontClient from "@/components/commerce/StorefrontClient";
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
    <div className="storefront-surface min-h-screen bg-background text-foreground">
      <Navigation />
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-20 sm:pt-24">
        <StorefrontClient initialData={initialData} initialTime={asOf}
          contact={session ? { name: session.name, email: session.email } : undefined} />
      </main>
      <Footer />
    </div>
  );
}
