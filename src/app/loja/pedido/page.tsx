import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import OrderReceiptClient from "@/components/commerce/OrderReceiptClient";
import { Button } from "@/components/ui/button";
import { getPublicCommerceSnapshot } from "@/lib/server/commerce";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Acompanhar pedido | CB Atos 29",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function ReceiptPage() {
  const { pickupLocation } = await getPublicCommerceSnapshot();

  return (
    <main className="min-h-screen bg-muted/30 px-4 py-12 sm:py-16">
      <div className="mx-auto max-w-2xl space-y-5">
        <Button asChild variant="ghost" className="-ml-3">
          <Link href="/loja"><ArrowLeft aria-hidden="true" /> Voltar à loja</Link>
        </Button>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Acompanhar pedido</h1>
        <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
          <OrderReceiptClient pickupLocation={pickupLocation} />
        </div>
      </div>
    </main>
  );
}
