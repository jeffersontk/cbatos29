import type { MinistryServiceKey } from "./types";

export const ministryServices = [
  { key: "ebd", label: "EBD 09:00", start: "09:00" },
  { key: "morning", label: "Culto da manhã 10:45", start: "10:45" },
  { key: "afternoon", label: "Culto da tarde 17:00", start: "17:00" },
  { key: "evening", label: "Culto da noite 19:30", start: "19:30" },
] as const satisfies readonly { key: MinistryServiceKey; label: string; start: string }[];
