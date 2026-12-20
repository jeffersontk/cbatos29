import type {
  ActivityPerson,
  ActivitySnapshot,
  AttendanceRecord,
  EbdClassRecord,
  EbdEnrollment,
  EbdLesson,
  EbdMaterial,
  EventRecord,
  EventRegistrationRecord,
  ManualCalendarEntry,
  MinistryInterestRecord,
  MinistryRecord,
  MinistryGroup,
  MinistryGroupMember,
  MinistryVolunteer,
  ServingAssignmentRecord,
} from "../../activities/types";
import { all, one } from "../db";
import type { Actor } from "../records";
import { deriveCalendar, resolveRange, type ActivityRange } from "./calendar";
import { generalMinistryManager, ministryPeopleManager, ministryScheduleManager, groupScheduleManager } from "./ministry-access";
import { managedEventIds, canManageEvent } from "./event-access";
import { eventManager, hasRole, teacher } from "./shared";

export function activitySnapshot(actor?: Actor, view?: "member", range?: ActivityRange): ActivitySnapshot {
  const bounds = resolveRange(range),
    id = actor?.id ?? "",
    admin = Boolean(actor?.admin && !view);
  const ownedEvents = JSON.stringify(actor && !view ? managedEventIds(actor) : []);
  const classRows = all<EbdClassRecord>(
    `SELECT c.*,t.name teacherName,
    (SELECT count(*) FROM ebd_enrollments n WHERE n.classId=c.id AND n.status='active') enrolled
    FROM ebd_classes c JOIN members t ON t.id=c.teacherId
    WHERE (? OR c.visibility='public') AND (c.archived=0 OR ? OR c.teacherId=? OR EXISTS(SELECT 1 FROM ebd_class_teachers et WHERE et.classId=c.id AND et.memberId=?) OR
      EXISTS(SELECT 1 FROM ebd_enrollments en WHERE en.classId=c.id AND en.memberId=?))
    ORDER BY c.name`,
    Number(Boolean(actor)),
    Number(admin),
    actor && !view && hasRole(actor, ["ebd_teacher"]) ? actor.id : "",
    actor && !view && hasRole(actor, ["ebd_teacher"]) ? actor.id : "",
    id,
  );
  const ministryRows = all<Omit<MinistryRecord, "openRoles"> & { openRoles: string }>(
    `SELECT m.*,(SELECT group_concat(ml.name, ' e ') FROM members ml WHERE ml.id=m.leaderId OR EXISTS(SELECT 1 FROM ministry_additional_leaders al WHERE al.ministryId=m.id AND al.memberId=ml.id)) leaderName,coalesce(sl.name,'') subLeaderName,
    (SELECT count(*) FROM ministry_volunteers v WHERE v.ministryId=m.id AND v.active=1) volunteers
    FROM act_ministries m JOIN members l ON l.id=m.leaderId LEFT JOIN members sl ON sl.id=m.subLeaderId WHERE m.archived=0 OR ? OR m.leaderId=? OR
      EXISTS(SELECT 1 FROM ministry_assignments a WHERE a.ministryId=m.id AND a.memberId=?) OR
      EXISTS(SELECT 1 FROM ministry_interests i WHERE i.ministryId=m.id AND i.memberId=?) OR
      EXISTS(SELECT 1 FROM ministry_volunteers v WHERE v.ministryId=m.id AND v.memberId=?) ORDER BY m.name`,
    Number(actor && !view && generalMinistryManager(actor)),
    actor && !view && hasRole(actor, ["ministry_leader", "ministry_subleader"]) ? actor.id : "",
    id,
    id,
    id,
  );
  const ownedClasses = JSON.stringify(
    classRows.filter((c) => actor && !view && teacher(actor, c.teacherId, c.id)).map((c) => c.id),
  );
  const ownedMinistries = JSON.stringify(
    ministryRows.filter((m) => actor && !view && ministryPeopleManager(actor, m)).map((m) => m.id),
  );
  const scheduleMinistries = new Set(ministryRows.filter(m=>actor && !view && (generalMinistryManager(actor)||ministryScheduleManager(actor,m))).map(m=>m.id));
  const groupRows=all<MinistryGroup>("SELECT g.*,p.name leaderName FROM ministry_groups g JOIN members p ON p.id=g.leaderId");
  const managedGroups=new Set(groupRows.filter(g=>actor && !view && groupScheduleManager(actor,g.id)).map(g=>g.id));
  const groupMembers=all<MinistryGroupMember>("SELECT gm.*,p.name memberName FROM ministry_group_members gm JOIN members p ON p.id=gm.memberId");
  const ministryGroups=actor ? groupRows.filter(g=>scheduleMinistries.has(g.ministryId)||managedGroups.has(g.id)||g.leaderId===id||groupMembers.some(gm=>gm.groupId===g.id&&gm.memberId===id)).map(g=>({...g,archived:Boolean(g.archived),canManageSchedule:!g.archived&&(scheduleMinistries.has(g.ministryId)||managedGroups.has(g.id))})) : [];
  const ministryGroupMembers=actor ? groupMembers.filter(gm=>gm.memberId===id || managedGroups.has(gm.groupId)||ministryGroups.some(g=>g.id===gm.groupId&&scheduleMinistries.has(g.ministryId))) : [];
  const visibleClasses = JSON.stringify(classRows.map((c) => c.id));
  const enrollments = actor
    ? all<EbdEnrollment>(
        `SELECT e.*,m.name memberName FROM ebd_enrollments e JOIN members m ON m.id=e.memberId
    WHERE e.memberId=? OR e.classId IN (SELECT value FROM json_each(?)) ORDER BY m.name`,
        id,
        ownedClasses,
      )
    : [];
  const lessonRows = all<EbdLesson & {attendanceCode:string}>(
    `SELECT id,classId,title,startAt,endAt,attendanceCode,checkinOpen,cancelled FROM ebd_lessons WHERE classId IN (SELECT value FROM json_each(?))
    AND (cancelled=0 OR classId IN (SELECT value FROM json_each(?)) OR
      EXISTS(SELECT 1 FROM ebd_attendance a WHERE a.lessonId=ebd_lessons.id AND a.memberId=?)) ORDER BY startAt`,
    visibleClasses,
    ownedClasses,
    id,
  );
  const canShowCode = new Set(
    classRows.filter((c) => actor && !view && teacher(actor, c.teacherId, c.id)).map((c) => c.id),
  );
  const lessons = lessonRows.map(({ attendanceCode, ...l }) => ({
    ...l,
    checkinOpen: Boolean(l.checkinOpen) && Boolean(actor),
    cancelled: Boolean(l.cancelled),
    ...(canShowCode.has(l.classId) ? { checkinCode:attendanceCode } : {}),
  }));
  const attendance = actor
    ? all<AttendanceRecord>(
        `SELECT a.*,m.name memberName FROM ebd_attendance a JOIN members m ON m.id=a.memberId
    JOIN ebd_lessons l ON l.id=a.lessonId WHERE a.memberId=? OR l.classId IN (SELECT value FROM json_each(?))`,
        id,
        ownedClasses,
      ).map((r) => ({ ...r, present: Boolean(r.present) }))
    : [];
  const materials = actor
    ? all<EbdMaterial>(
        `SELECT f.id,f.classId,f.name,f.mime,f.bytes,f.createdAt,f.lessonId,f.description FROM ebd_materials f JOIN ebd_classes c ON c.id=f.classId
    WHERE f.deleted=0 AND c.archived=0 AND (f.classId IN (SELECT value FROM json_each(?)) OR EXISTS(
      SELECT 1 FROM ebd_enrollments n WHERE n.classId=c.id AND n.memberId=? AND n.status='active')) ORDER BY f.createdAt DESC`,
        ownedClasses,
        id,
      )
    : [];
  const interests = actor
    ? all<MinistryInterestRecord>(
        `SELECT i.*,m.name memberName FROM ministry_interests i JOIN members m ON m.id=i.memberId
    WHERE i.memberId=? OR i.ministryId IN (SELECT value FROM json_each(?)) ORDER BY i.rowid DESC`,
        id,
        ownedMinistries,
      )
    : [];
  const volunteers = actor
    ? all<MinistryVolunteer>(
        `SELECT v.*,m.name memberName FROM ministry_volunteers v JOIN members m ON m.id=v.memberId
    WHERE v.memberId=? OR v.ministryId IN (SELECT value FROM json_each(?)) OR EXISTS(SELECT 1 FROM ministry_group_members gm JOIN ministry_groups g ON g.id=gm.groupId WHERE gm.memberId=v.memberId AND g.ministryId=v.ministryId AND gm.groupId IN (SELECT value FROM json_each(?))) ORDER BY m.name`,
        id,
        JSON.stringify([...scheduleMinistries]),
        JSON.stringify([...managedGroups]),
      ).map((v) => ({ ...v, active: Boolean(v.active) }))
    : [];
  const assignments = actor
    ? all<ServingAssignmentRecord>(
        `SELECT a.*,m.name memberName FROM ministry_assignments a JOIN members m ON m.id=a.memberId
    WHERE a.memberId=? OR a.ministryId IN (SELECT value FROM json_each(?)) OR a.groupId IN (SELECT value FROM json_each(?)) ORDER BY a.startAt`,
        id,
        JSON.stringify([...scheduleMinistries]),
        JSON.stringify([...managedGroups]),
      )
    : [];
  const events = all<EventRecord>(
    `SELECT e.*,(SELECT occupied FROM event_occupancy v WHERE v.id=e.id) registrations,
    (SELECT count(*) FROM event_registrations r WHERE r.eventId=e.id AND r.status='waiting') waiting FROM act_events e
    WHERE e.id IN (SELECT value FROM json_each(?)) OR (e.status='published' AND (? OR e.visibility='public')) OR
    (e.status='cancelled' AND EXISTS(SELECT 1 FROM event_registrations r WHERE r.eventId=e.id AND r.memberId=?)) ORDER BY e.startAt`,
    ownedEvents,
    Number(Boolean(actor)),
    id,
  );
  const registrations = actor
    ? all<EventRegistrationRecord>(
        `SELECT r.*,m.name memberName FROM event_registrations r JOIN members m ON m.id=r.memberId
    WHERE r.eventId IN (SELECT value FROM json_each(?)) OR r.memberId=? ORDER BY r.rowid ASC`,
        ownedEvents,
        id,
      ).map((r) => ({
        ...r,
        confirmationCode: r.memberId === id && r.status === "confirmed" ? r.confirmationCode : "",
      }))
    : [];
  const related = JSON.stringify([
    ...new Set([
      id,
      ...enrollments.map((r) => r.memberId),
      ...interests.map((r) => r.memberId),
      ...volunteers.map((r) => r.memberId),
    ]),
  ]);
  const people = actor
    ? all<Omit<ActivityPerson, "roles"> & { roles: string }>(
        `SELECT id,name,roles FROM members WHERE archived=0 AND approved=1
    AND (? OR id IN (SELECT value FROM json_each(?))) ORDER BY name`,
        Number(admin || Boolean(actor && !view && (generalMinistryManager(actor)||ministryRows.some(m=>ministryPeopleManager(actor,m))))),
        related,
      ).map((p) => ({ ...p, roles: JSON.parse(p.roles) }))
    : [];
  const manualEntries = all<ManualCalendarEntry>(
    `SELECT id,title,details,startAt,endAt,visibility,category,recurrence,until,
    CASE WHEN ownerId=? THEN ownerId ELSE '' END ownerId FROM calendar_entries
    WHERE visibility='public' OR (visibility='members' AND ?) OR ownerId=? ORDER BY startAt`,
    id,
    Number(Boolean(actor)),
    id,
  );
  const snapshot: ActivitySnapshot = {
    generatedAt: Date.now(),
    people,
    classes: classRows.map((c) => ({
      ...c,
      canManage: Boolean(actor && !view && teacher(actor,c.teacherId,c.id)),
      teacherIds: actor ? [c.teacherId,...all<{memberId:string}>('SELECT memberId FROM ebd_class_teachers WHERE classId=?',c.id).map(row=>row.memberId)] : [],
      teacherNames: actor ? [c.teacherName,...all<{name:string}>('SELECT m.name FROM members m JOIN ebd_class_teachers t ON t.memberId=m.id WHERE t.classId=? ORDER BY m.name',c.id).map(row=>row.name)] : [],
      teacherId: actor ? c.teacherId : "",
      teacherName: actor ? c.teacherName : "",
      archived: Boolean(c.archived),
    })),
    enrollments,
    lessons,
    attendance,
    materials,
    pendingMinistries: actor?.admin && !view ? all<{name:string;profile:string;pendingLeaders:string}>("SELECT name,profile,pendingLeaders FROM ministry_import_directory WHERE ministryId IS NULL ORDER BY name").map(r=>({name:r.name,profile:r.profile,leaderNames:JSON.parse(r.pendingLeaders)})) : [],
    ministries: ministryRows.map((m) => ({
      additionalLeaderIds: actor ? all<{memberId:string}>("SELECT memberId FROM ministry_additional_leaders WHERE ministryId=?",m.id).map(r=>r.memberId) : [],
      pendingLeaderNames: actor && !view && generalMinistryManager(actor) ? JSON.parse(one<{pendingLeaders:string}>("SELECT pendingLeaders FROM ministry_import_directory WHERE ministryId=?",m.id)?.pendingLeaders??"[]") : [],
      ...m,
      canManagePeople: Boolean(actor && !view && ministryPeopleManager(actor,m)),
      canManageSettings: Boolean(actor && !view && ministryPeopleManager(actor,m)),
      canManageSchedule: Boolean(actor && !view && (ministryScheduleManager(actor,m)||groupRows.some(g=>g.ministryId===m.id&&managedGroups.has(g.id)))),
      subLeaderId: actor ? m.subLeaderId : null,
      subLeaderName: actor ? m.subLeaderName : "",
      leaderId: actor ? m.leaderId : "",
      leaderName: actor ? m.leaderName : "",
      openRoles: JSON.parse(m.openRoles),
      archived: Boolean(m.archived),
    })),
    ministryGroups,
    ministryGroupMembers,
    interests,
    volunteers,
    assignments,
    eventComments: actor ? all<{id:string;eventId:string;authorName:string;body:string;createdAt:string;memberId:string}>(`SELECT c.id,c.eventId,p.name authorName,c.body,c.createdAt,c.memberId FROM event_comments c JOIN members p ON p.id=c.memberId JOIN act_events e ON e.id=c.eventId WHERE c.archived=0 AND p.archived=0 AND e.status='published' AND e.endAt<=? AND c.eventId IN (SELECT value FROM json_each(?)) ORDER BY c.createdAt DESC,c.rowid DESC`, new Date().toISOString(), JSON.stringify(events.map(event=>event.id))).map(({memberId,...comment})=>({...comment,canDelete:actor.admin||memberId===actor.id})) : [],
    events: events.map(event => ({...event, canManage: Boolean(actor && !view && canManageEvent(actor,event)), creatorId: actor && !view && canManageEvent(actor,event) ? event.creatorId : null, responsibleId: actor && !view && canManageEvent(actor,event) ? event.responsibleId : null})),
    eventResponsibleCandidates: admin ? all<{id:string;name:string;roles:string}>("SELECT id,name,roles FROM members WHERE archived=0 AND approved=1 ORDER BY name").map(person=>({...person,roles:JSON.parse(person.roles)})).filter(person=>eventManager({...actor!,id:person.id,member:{...actor!.member,...person},admin:person.roles.includes("admin")})) : [],
    canAssignEventResponsible: admin,
    registrations,
    manualEntries,
    calendar: [],
    birthdayVisible: Boolean(
      actor && one("SELECT 1 FROM birthday_preferences WHERE memberId=? AND visible=1", id),
    ),
  };
  snapshot.calendar = deriveCalendar(snapshot, actor?.id, bounds);
  return snapshot;
}
