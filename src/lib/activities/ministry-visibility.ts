import type { AppSession } from "../auth/session";
import type { MinistryRecord } from "./types";

export function canOpenMinistry(ministry:MinistryRecord,session:AppSession) {
  if(session.roles.some(role=>role==="admin"||role==="ministries_general_leader")) return true;
  const flags=[ministry.canManagePeople,ministry.canManageSchedule,ministry.canManageSettings];
  if(flags.some(flag=>flag!==undefined)) return flags.some(Boolean);
  return ministry.leaderId===session.memberId || ministry.subLeaderId===session.memberId;
}
