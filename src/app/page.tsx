import Footer from "@/components/Footer";
import Navigation from "@/components/Navigation";
import LandingContent from "@/components/landing/LandingContent";
import { getLandingDocument } from "@/lib/server/landing";
import { landingTheme } from "@/lib/landing/theme";
import { getPublicActivitySnapshot } from "@/lib/server/activities";

export const dynamic = "force-dynamic";

export default function Home() {
  const {settings}=getLandingDocument();
  const publicData=getPublicActivitySnapshot();
  const scheduled=new Set(publicData.calendar.filter(item=>item.source==="event").map(item=>item.sourceId));
  const events=publicData.events.filter(item=>item.status==="published" && item.visibility==="public" && scheduled.has(item.id)).sort((a,b)=>a.startAt.localeCompare(b.startAt)).slice(0,3);
  return (
    <div className="min-h-screen bg-background" style={landingTheme(settings.primaryColor)}>
      <Navigation minimal branding={{name:settings.siteName,subtitle:settings.siteSubtitle}} showDonation={settings.donationEnabled}/>
      <main>
        <LandingContent settings={settings} events={events}/>
      </main>
      <Footer compact footerText={settings.footerText}/>
    </div>
  );
}
