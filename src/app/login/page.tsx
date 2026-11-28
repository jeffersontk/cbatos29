import LoginPageClient from "@/components/auth/LoginPageClient";
import { getAuthSession } from "@/lib/auth/server";
import { Suspense } from "react";
import { googleConfigured } from "@/lib/server/google";
import { getLandingDocument } from "@/lib/server/landing";

export default async function LoginPage() {
  const currentSession = await getAuthSession();
  const {settings}=getLandingDocument();
  const appearance={loginBackgroundPreset:settings.loginBackgroundPreset,loginBackgroundId:settings.loginBackgroundId,loginBackgroundAlt:settings.loginBackgroundAlt,loginPanelPreset:settings.loginPanelPreset,loginPanelId:settings.loginPanelId,loginPanelAlt:settings.loginPanelAlt};

  return <Suspense fallback={<p>Carregando...</p>}><LoginPageClient currentSession={currentSession} googleConfigured={googleConfigured()} appearance={appearance} /></Suspense>;
}
