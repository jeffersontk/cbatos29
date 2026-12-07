import { one } from "./db";
export function hasBroadcastAssignment(memberId:string) {
 return !!one(`SELECT 1 FROM ministry_groups g JOIN act_ministries m ON m.id=g.ministryId
 JOIN landing_settings s ON s.id=1 AND json_extract(s.settings,'$.broadcastGroupId')=g.id
 JOIN members p ON p.id=? AND p.approved=1 AND p.archived=0
 WHERE g.archived=0 AND m.archived=0 AND (
 (EXISTS(SELECT 1 FROM ministry_volunteers v WHERE v.ministryId=m.id AND v.memberId=p.id AND v.active=1)
 AND (g.leaderId=p.id OR EXISTS(SELECT 1 FROM ministry_group_members gm WHERE gm.groupId=g.id AND gm.memberId=p.id)))
 OR (g.leaderId=p.id AND m.leaderId=p.id AND EXISTS(SELECT 1 FROM json_each(p.roles) WHERE value IN ('ministry_leader','ministries_general_leader'))))
 `,memberId);
}
export function hasMinistryManagementAssignment(memberId:string) {
 return !!one(`SELECT 1 FROM act_ministries sm JOIN members sp ON sp.id=sm.subLeaderId WHERE sp.id=? AND sp.approved=1 AND sp.archived=0 AND sm.archived=0 AND (EXISTS(SELECT 1 FROM json_each(sp.roles) WHERE value IN ('admin','ministry_subleader')) OR EXISTS(SELECT 1 FROM ministry_volunteers v WHERE v.memberId=sp.id AND v.ministryId=sm.id AND v.active=1)) UNION ALL SELECT 1 FROM ministry_groups g JOIN act_ministries m ON m.id=g.ministryId JOIN members p ON p.id=g.leaderId
 WHERE p.id=? AND p.approved=1 AND p.archived=0 AND g.archived=0 AND m.archived=0 AND
 (EXISTS(SELECT 1 FROM ministry_volunteers v WHERE v.ministryId=m.id AND v.memberId=p.id AND v.active=1)
 OR (m.leaderId=p.id AND EXISTS(SELECT 1 FROM json_each(p.roles) WHERE value IN ('ministry_leader','ministries_general_leader'))))`,memberId,memberId);
}
