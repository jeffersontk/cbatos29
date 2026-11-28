import type { AppUserRole } from "../auth/session";

export type Visibility = "public" | "members" | "private";
export interface ActivityPerson { id: string; name: string; roles: AppUserRole[] }
export interface EbdClassRecord {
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
  id: string; classId: string; name: string; mime: string; bytes: number; createdAt: string;
}
export interface MinistryRecord {
  id: string; name: string; description: string; leaderId: string; leaderName: string;
  openRoles: string[]; archived: boolean; volunteers: number;
}
export interface MinistryInterestRecord {
  id: string; ministryId: string; memberId: string; memberName: string; availability: string;
  status: "new" | "conversation" | "integrated" | "declined";
}
export interface MinistryVolunteer {
  id: string; ministryId: string; memberId: string; memberName: string; role: string; active: boolean;
}
export interface ServingAssignmentRecord {
  id: string; ministryId: string; memberId: string; memberName: string; role: string;
  startAt: string; endAt: string; notes: string; status: "pending" | "confirmed" | "replacement" | "cancelled";
}
export interface EventRecord {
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
export interface ActivitySnapshot {
  generatedAt?: number;
  people: ActivityPerson[];
  classes: EbdClassRecord[]; enrollments: EbdEnrollment[]; lessons: EbdLesson[];
  attendance: AttendanceRecord[]; materials: EbdMaterial[];
  ministries: MinistryRecord[]; interests: MinistryInterestRecord[];
  volunteers: MinistryVolunteer[]; assignments: ServingAssignmentRecord[];
  events: EventRecord[]; registrations: EventRegistrationRecord[];
  manualEntries: ManualCalendarEntry[]; calendar: ActivityCalendarItem[];
  birthdayVisible: boolean;
}
export type ActivityAction =
  | "class.save" | "class.archive" | "class.enroll" | "class.unenroll"
  | "lesson.save" | "lesson.cancel" | "lesson.checkin" | "attendance.save" | "material.delete"
  | "ministry.save" | "ministry.archive" | "ministry.interest" | "interest.review"
  | "volunteer.save" | "assignment.save" | "assignment.respond" | "assignment.cancel"
  | "event.save" | "event.cancel" | "event.register" | "registration.cancel" | "event.checkin"
  | "calendar.save" | "calendar.delete" | "calendar.birthday";
export interface ActivityResponse { data: ActivitySnapshot; message: string }
