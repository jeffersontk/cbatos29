import ThemeProvider from "@/components/theme/ThemeProvider";
import NavigationSettingsProvider from "@/components/NavigationSettings";
import {getLandingDocument} from "@/lib/server/landing";
import PwaProvider from "@/components/pwa/PwaProvider";
import type { Metadata, Viewport } from "next";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/700.css";

import "./globals.css";

export const metadata: Metadata = {
  title: "CB Atos 29 | Plataforma da Igreja",
  applicationName: "CB Atos 29",
  appleWebApp: {capable:true,title:"Atos 29",statusBarStyle:"default"},
  description:
    "Site institucional e plataforma de gestao da CB Atos 29 para membros, EBD, celulas, ministerios, eventos, calendario e loja.",
};

export const viewport: Viewport={themeColor:"#101827",width:"device-width",initialScale:1,viewportFit:"auto"};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const {settings}=getLandingDocument();
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="system-glass font-sans antialiased"><ThemeProvider><NavigationSettingsProvider settings={{branding:{name:settings.siteName,subtitle:settings.siteSubtitle},showDonation:settings.donationEnabled,address:settings.address,serviceTimes:settings.serviceTimes,footerText:settings.footerText}}><PwaProvider>{children}</PwaProvider></NavigationSettingsProvider></ThemeProvider></body>
    </html>
  );
}
