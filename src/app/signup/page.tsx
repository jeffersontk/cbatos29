import SignupPageClient from "@/components/auth/SignupPageClient";
import { getAuthSession } from "@/lib/auth/server";
import { Suspense } from "react";
import { googleConfigured } from "@/lib/server/google";

export default async function SignupPage() {
  const currentSession = await getAuthSession();

  return <Suspense fallback={<p>Carregando...</p>}><SignupPageClient currentSession={currentSession} googleConfigured={googleConfigured()} /></Suspense>;
}
