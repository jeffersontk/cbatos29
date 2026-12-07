export interface LandingSettings {
  broadcastGroupId:string|null;
  heroTitle:string;heroDescription:string;watchTitle:string;watchDescription:string;watchUrl:string;watchArchive:string;
  siteName:string;siteSubtitle:string;aboutLabel:string;aboutTitle:string;aboutText:string;
  address:string;serviceTimes:string;imagePreset:"worship"|"building"|"community";imageId:string|null;imageAlt:string;
  aboutImagePreset:"worship"|"building"|"community";aboutImageId:string|null;aboutImageAlt:string;
  historyImagePreset:"worship"|"building"|"community";historyImageId:string|null;historyImageAlt:string;
  loginBackgroundPreset:"worship"|"building"|"community";loginBackgroundId:string|null;loginBackgroundAlt:string;
  loginPanelPreset:"worship"|"building"|"community";loginPanelId:string|null;loginPanelAlt:string;
  primaryColor:string;donationEnabled:boolean;donationTitle:string;donationDescription:string;
  pixKey:string;pixBeneficiary:string;footerText:string;
}
export interface LandingDocument {settings:LandingSettings;revision:number;updatedAt:string|null}
export type BroadcastSettings=Pick<LandingSettings,"watchTitle"|"watchDescription"|"watchUrl"|"watchArchive">;
export interface BroadcastDocument {settings:BroadcastSettings;revision:number;updatedAt:string|null}
export type LoginAppearance=Pick<LandingSettings,"loginBackgroundPreset"|"loginBackgroundId"|"loginBackgroundAlt"|"loginPanelPreset"|"loginPanelId"|"loginPanelAlt">;
