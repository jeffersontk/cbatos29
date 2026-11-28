export const activityMigration = `
CREATE TABLE ebd_classes (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, teacherId TEXT NOT NULL REFERENCES members(id),
  capacity INTEGER NOT NULL CHECK(capacity>0), room TEXT NOT NULL, visibility TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE ebd_enrollments (
  id TEXT PRIMARY KEY, classId TEXT NOT NULL REFERENCES ebd_classes(id), memberId TEXT NOT NULL REFERENCES members(id),
  status TEXT NOT NULL, UNIQUE(classId,memberId)
);
CREATE TABLE ebd_lessons (
  id TEXT PRIMARY KEY, classId TEXT NOT NULL REFERENCES ebd_classes(id), title TEXT NOT NULL, startAt TEXT NOT NULL,
  endAt TEXT NOT NULL, checkinCode TEXT NOT NULL UNIQUE, checkinOpen INTEGER NOT NULL, cancelled INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE ebd_attendance (
  lessonId TEXT NOT NULL REFERENCES ebd_lessons(id), memberId TEXT NOT NULL REFERENCES members(id), present INTEGER NOT NULL,
  recordedAt TEXT NOT NULL, PRIMARY KEY(lessonId,memberId)
);
CREATE TABLE ebd_materials (
  id TEXT PRIMARY KEY, classId TEXT NOT NULL REFERENCES ebd_classes(id), name TEXT NOT NULL, mime TEXT NOT NULL,
  bytes INTEGER NOT NULL, createdAt TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE act_ministries (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, leaderId TEXT NOT NULL REFERENCES members(id),
  openRoles TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE ministry_interests (
  id TEXT PRIMARY KEY, ministryId TEXT NOT NULL REFERENCES act_ministries(id), memberId TEXT NOT NULL REFERENCES members(id),
  availability TEXT NOT NULL,status TEXT NOT NULL, UNIQUE(ministryId,memberId)
);
CREATE TABLE ministry_volunteers (
  id TEXT PRIMARY KEY, ministryId TEXT NOT NULL REFERENCES act_ministries(id), memberId TEXT NOT NULL REFERENCES members(id),
  role TEXT NOT NULL, active INTEGER NOT NULL, UNIQUE(ministryId,memberId)
);
CREATE TABLE ministry_assignments (
  id TEXT PRIMARY KEY, ministryId TEXT NOT NULL REFERENCES act_ministries(id), memberId TEXT NOT NULL REFERENCES members(id),
  role TEXT NOT NULL,startAt TEXT NOT NULL,endAt TEXT NOT NULL,notes TEXT NOT NULL,status TEXT NOT NULL
);
CREATE INDEX assignment_schedule ON ministry_assignments(memberId,startAt,endAt);
CREATE TABLE act_events (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, location TEXT NOT NULL, startAt TEXT NOT NULL,
  endAt TEXT NOT NULL,capacity INTEGER NOT NULL CHECK(capacity>0),status TEXT NOT NULL,visibility TEXT NOT NULL
);
CREATE TABLE event_registrations (
  id TEXT PRIMARY KEY, eventId TEXT NOT NULL REFERENCES act_events(id), memberId TEXT NOT NULL REFERENCES members(id),
  status TEXT NOT NULL, confirmationCode TEXT NOT NULL UNIQUE,createdAt TEXT NOT NULL,checkedInAt TEXT
);
CREATE UNIQUE INDEX one_event_registration ON event_registrations(eventId,memberId) WHERE status <> 'cancelled';
CREATE INDEX event_queue ON event_registrations(eventId,status,createdAt);
CREATE TABLE calendar_entries (
  id TEXT PRIMARY KEY,title TEXT NOT NULL,details TEXT NOT NULL,startAt TEXT NOT NULL,endAt TEXT NOT NULL,
  visibility TEXT NOT NULL,category TEXT NOT NULL,recurrence TEXT NOT NULL,until TEXT,ownerId TEXT NOT NULL REFERENCES members(id)
);
CREATE TABLE birthday_preferences (memberId TEXT PRIMARY KEY REFERENCES members(id), visible INTEGER NOT NULL);
CREATE TRIGGER event_vacancy AFTER UPDATE OF status ON event_registrations
WHEN OLD.status='confirmed' AND NEW.status='cancelled' AND EXISTS
  (SELECT 1 FROM act_events WHERE id=NEW.eventId AND status='published' AND endAt>strftime('%Y-%m-%dT%H:%M:%fZ','now'))
BEGIN
  UPDATE event_registrations SET status='confirmed' WHERE id=(
    SELECT r.id FROM event_registrations r JOIN members m ON m.id=r.memberId
    WHERE r.eventId=NEW.eventId AND r.status='waiting' AND m.archived=0 AND m.approved=1 ORDER BY r.rowid LIMIT 1);
END;
CREATE TRIGGER activity_archive_member AFTER UPDATE OF archived ON members WHEN NEW.archived=1 AND OLD.archived=0
BEGIN
  UPDATE ebd_enrollments SET status='cancelled' WHERE memberId=NEW.id AND status='active';
  UPDATE ministry_volunteers SET active=0 WHERE memberId=NEW.id;
  UPDATE ministry_assignments SET status='cancelled' WHERE memberId=NEW.id AND endAt>strftime('%Y-%m-%dT%H:%M:%fZ','now');
  UPDATE event_registrations SET status='cancelled' WHERE memberId=NEW.id AND status<>'cancelled' AND checkedInAt IS NULL
    AND eventId IN (SELECT id FROM act_events WHERE endAt>strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;`;

// Repair separately so existing activity databases receive the trigger update.
export const activityRepairMigration = `
DROP TRIGGER activity_archive_member;
CREATE TRIGGER activity_archive_member AFTER UPDATE OF archived ON members WHEN NEW.archived=1 AND OLD.archived=0
BEGIN
  UPDATE ebd_enrollments SET status='cancelled' WHERE memberId=NEW.id AND status='active';
  UPDATE ministry_volunteers SET active=0 WHERE memberId=NEW.id;
  UPDATE ministry_interests SET status='declined' WHERE memberId=NEW.id;
  UPDATE ministry_assignments SET status='cancelled' WHERE memberId=NEW.id AND endAt>strftime('%Y-%m-%dT%H:%M:%fZ','now');
  UPDATE event_registrations SET status='cancelled' WHERE memberId=NEW.id AND status<>'cancelled' AND checkedInAt IS NULL
    AND eventId IN (SELECT id FROM act_events WHERE endAt>strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;
UPDATE ministry_interests SET status='declined' WHERE status<>'declined' AND
  (memberId IN (SELECT id FROM members WHERE archived=1) OR ministryId IN (SELECT id FROM act_ministries WHERE archived=1));
`;

export const activityStateRepairMigration = `
UPDATE ministry_volunteers SET active=0 WHERE
  ministryId IN (SELECT id FROM act_ministries WHERE archived=1) OR
  memberId IN (SELECT id FROM members WHERE archived=1);
UPDATE ministry_interests SET status='declined' WHERE
  ministryId IN (SELECT id FROM act_ministries WHERE archived=1) OR
  memberId IN (SELECT id FROM members WHERE archived=1) OR
  (status='integrated' AND NOT EXISTS (
    SELECT 1 FROM ministry_volunteers v WHERE v.ministryId=ministry_interests.ministryId
      AND v.memberId=ministry_interests.memberId AND v.active=1
  ));
`;
