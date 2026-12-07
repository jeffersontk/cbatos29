import PixDonation from "./PixDonation";
import { landingDefaults } from "@/lib/landing/defaults";
import type { LandingSettings } from "@/lib/landing/types";

export default function OfferingsSection({settings=landingDefaults}:{settings?:LandingSettings}) {
  return <section id="doacao" aria-labelledby="donation-title" className="scroll-mt-24 border-t bg-[#101827] text-white px-4 py-14 sm:px-6 sm:py-20">
    <div className="mx-auto grid max-w-6xl items-center gap-7 md:grid-cols-2 md:gap-14">
      <div className="max-w-lg space-y-4"><p className="text-sm font-semibold uppercase tracking-[0.18em] text-sky-200">Doação</p><h2 id="donation-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">{settings.donationTitle}</h2><p className="whitespace-pre-line text-base leading-relaxed text-muted-foreground">{settings.donationDescription}</p></div>
      <PixDonation key={settings.pixKey} pixKey={settings.pixKey} beneficiary={settings.pixBeneficiary}/>
    </div>
  </section>;
}
