import type { AppUserRole } from "../auth/session";

export type Visibility = "public" | "members" | "private";
export interface ActivityPerson { id: string; name: string; roles: AppUserRole[] }
export interface EbdClassRecord {
  teacherIds?: string[]; teacherNames?: string[]; canManage?: boolean;
  id: string; name: string; description: string; teacherId: string; teacherName: string;
  capacity: number; room: string; visibility: "public" | "members"; archived: boolean; enrolled: number;
}
export interface EbdEnrollment {
  id: string; classId: string; memberId: string; memberName: string; status: "active" | "cancelled";
}
export interface EbdLesson {
  id: string; classId: string; title: string; startAt: string; endAt: string; cancelled: boolean;
  checkinCode?: string; checkinOpen: boolean;
}
export interface AttendanceRecord {
  lessonId: string; memberId: string; memberName: string; present: boolean; recordedAt: string;
}
export interface EbdMaterial {
  lessonId?: string | null; description?: string;
  id: string; classId: string; name: string; mime: string; bytes: number; createdAt: string;
}
export interface MinistryRecord {
  additionalLeaderIds?: string[];
  pendingLeaderNames?: string[];
  id: string; name: string; description: string; leaderId: string; leaderName: string;
  subLeaderId?: string | null; subLeaderName?: string;
  canManagePeople?: boolean; canManageSchedule?: boolean; canManageSettings?: boolean;
  openRoles: string[]; archived: boolean; volunteers: number;
}
export interface MinistryGroup {
  id: string; ministryId: string; name: string; leaderId: string; leaderName: string; archived: boolean; canManageSchedule?: boolean;
}
export interface MinistryGroupMember { groupId: string; memberId: string; memberName: string }
export interface MinistryInterestRecord {
  id: string; ministryId: string; memberId: string; memberName: string; availability: string;
  status: "new" | "conversation" | "integrated" | "declined";
}
export interface MinistryVolunteer {
  id: string; ministryId: string; memberId: string; memberName: string; role: string; active: boolean;
}
export interface ServingAssignmentRecord {
  groupId?: string | null;
  id: string; ministryId: string; memberId: string; memberName: string; role: string;
  startAt: string; endAt: string; notes: string; status: "pending" | "confirmed" | "replacement" | "cancelled";
}
export type MinistryServiceKey = "ebd" | "morning" | "afternoon" | "evening";
export type MinistryScheduleDraft = Partial<ServingAssignmentRecord> & {
  date?: string; services?: MinistryServiceKey[]; durationMinutes?: number;
};
export interface EventRecord {
  creatorId?: string | null; responsibleId?: string | null; canManage?: boolean;
  imageUrl?: string;
  admission?: "free" | "paid_public" | "paid_members"; priceCents?: number;
  id: string; title: string; description: string; location: string; startAt: string; endAt: string;
  capacity: number; status: "draft" | "published" | "cancelled"; visibility: "public" | "members";
  registrations: number; waiting: number;
}
export interface EventRegistrationRecord {
  id: string; eventId: string; memberId: string; memberName: string;
  status: "confirmed" | "waiting" | "cancelled"; confirmationCode: string;
  createdAt: string; checkedInAt: string | null;
}
export interface ManualCalendarEntry {
  id: string; title: string; details: string; startAt: string; endAt: string;
  visibility: Visibility; category: "Culto" | "Reunião" | "Outro";
  recurrence: "none" | "weekly" | "monthly"; until: string | null; ownerId: string;
}
export interface ActivityCalendarItem {
  id: string; sourceId: string; title: string; details: string; startAt: string; endAt: string;
  visibility: Visibility; category: string;
  source: "manual" | "ebd" | "event" | "serving" | "birthday";
}
export interface EventComment {id:string;eventId:string;authorName:string;body:string;createdAt:string;canDelete:boolean}
export interface ActivitySnapshot {
  eventResponsibleCandidates?: ActivityPerson[]; canAssignEventResponsible?: boolean;
  eventComments?: EventComment[];
  generatedAt?: number;
  people: ActivityPerson[];
  classes: EbdClassRecord[]; enrollments: EbdEnrollment[]; lessons: EbdLesson[];
  attendance: AttendanceRecord[]; materials: EbdMaterial[];
  ministryGroups?: MinistryGroup[]; ministryGroupMembers?: MinistryGroupMember[];
  ministries: MinistryRecord[]; interests: MinistryInterestRecord[];
  volunteers: MinistryVolunteer[]; assignments: ServingAssignmentRecord[];
  events: EventRecord[]; registrations: EventRegistrationRecord[];
  manualEntries: ManualCalendarEntry[]; calendar: ActivityCalendarItem[];
  birthdayVisible: boolean;
  pendingMinistries?: Array<{name:string;profile:string;leaderNames:string[]}>;
}
export type ActivityAction =
  | "class.save" | "class.archive" | "class.enroll" | "class.unenroll"
  | "lesson.attendance.bulk" | "lesson.save" | "lesson.cancel" | "lesson.checkin" | "attendance.save" | "material.delete"
  | "ministry.group.save" | "ministry.group.member"
  | "ministry.save" | "ministry.roles.save" | "ministry.role.create" | "ministry.archive" | "ministry.interest" | "interest.review"
  | "volunteer.save" | "assignment.save" | "assignment.schedule" | "assignment.respond" | "assignment.cancel"
  | "event.comment" | "event.comment.remove" | "event.save" | "event.cancel" | "event.register" | "registration.cancel" | "event.checkin"
  | "calendar.save" | "calendar.delete" | "calendar.birthday";
export interface ActivityResponse { data: ActivitySnapshot; message: string }
