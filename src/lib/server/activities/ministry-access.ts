import type { MinistryRecord } from "../../activities/types";
import { one } from "../db";
import type { Actor } from "../records";
import { hasRole } from "./shared";
export const generalMinistryManager = (a:Actor) => a.admin || hasRole(a,["ministries_general_leader"]);
export const additionalMinistryLeader=(memberId:string,ministryId:string)=>!!one("SELECT 1 FROM ministry_additional_leaders WHERE ministryId=? AND memberId=?",ministryId,memberId);
export const ministryPeopleManager = (a:Actor,m:Pick<MinistryRecord,"id"|"leaderId"|"archived">) => !m.archived && (generalMinistryManager(a) || ((a.id===m.leaderId || additionalMinistryLeader(a.id,m.id)) && hasRole(a,["ministry_leader"])));
export const ministryScheduleManager = (a:Actor,m:Pick<MinistryRecord,"id"|"leaderId"|"subLeaderId"|"archived">) => ministryPeopleManager(a,m) || (!m.archived && a.id===m.subLeaderId && !!a.member.approved && (hasRole(a,["admin","ministry_subleader"]) || activeVolunteer(a.id,m.id)));
export function activeVolunteer(memberId:string,ministryId:string) { return !!one("SELECT 1 FROM ministry_volunteers v JOIN members p ON p.id=v.memberId WHERE v.memberId=? AND v.ministryId=? AND v.active=1 AND p.approved=1 AND p.archived=0",memberId,ministryId); }
export function groupScheduleManager(a:Actor,groupId:string) {
 const g=one<{leaderId:string;ministryId:string;archived:number}>("SELECT * FROM ministry_groups WHERE id=?",groupId);
 if(!g || g.archived || g.leaderId!==a.id || !a.member.approved) return false;
 const m=one<MinistryRecord>("SELECT * FROM act_ministries WHERE id=?",g.ministryId);
 return !!m && !m.archived && (activeVolunteer(a.id,g.ministryId) || ((a.id===m.leaderId || additionalMinistryLeader(a.id,m.id)) && hasRole(a,["ministry_leader"])));
}
