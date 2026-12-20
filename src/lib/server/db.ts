import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { activityMigration, activityRepairMigration, activityStateRepairMigration } from "./activities/schema";
import { commerceMigration } from "./commerce/schema";
import { cellHierarchyMigration } from "./cell-hierarchy-schema";
import { landingMigration } from "./landing-schema";

import { ministryHierarchyMigration } from "./ministry-hierarchy-schema";

const migrations = [
  `CREATE TABLE members (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    passwordHash TEXT, source TEXT NOT NULL DEFAULT 'imported',
    roles TEXT NOT NULL DEFAULT '["member_common"]', phone TEXT NOT NULL DEFAULT '',
    neighborhood TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'Em integracao',
    journeyStep TEXT NOT NULL DEFAULT '', joinedAt TEXT NOT NULL DEFAULT (date('now')),
    ebdClass TEXT NOT NULL DEFAULT '', ministries TEXT NOT NULL DEFAULT '[]',
    birthday TEXT NOT NULL DEFAULT '', approved INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0, cellId TEXT REFERENCES cells(id)
  );
  CREATE TABLE cells (
    id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, neighborhood TEXT NOT NULL,
    leaderId TEXT REFERENCES members(id), schedule TEXT NOT NULL DEFAULT '',
    focus TEXT NOT NULL DEFAULT '', capacity INTEGER NOT NULL CHECK(capacity > 0),
    archived INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX members_cell ON members(cellId);
  CREATE TABLE family (
    id TEXT PRIMARY KEY, memberId TEXT NOT NULL REFERENCES members(id), name TEXT NOT NULL,
    relationship TEXT NOT NULL, phone TEXT NOT NULL, birthday TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL, linkedToCell INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX family_member ON family(memberId);
  CREATE TABLE cell_requests (
    id TEXT PRIMARY KEY, memberId TEXT NOT NULL REFERENCES members(id), cellId TEXT NOT NULL REFERENCES cells(id),
    status TEXT NOT NULL DEFAULT 'pending', createdAt TEXT NOT NULL
  );
  CREATE UNIQUE INDEX one_pending_cell ON cell_requests(memberId) WHERE status='pending';
  CREATE TABLE profile_changes (
    id TEXT PRIMARY KEY, memberId TEXT NOT NULL REFERENCES members(id), email TEXT NOT NULL COLLATE NOCASE,
    status TEXT NOT NULL DEFAULT 'pending', createdAt TEXT NOT NULL
  );
  CREATE UNIQUE INDEX one_pending_email ON profile_changes(memberId) WHERE status='pending';
  CREATE TABLE expansion (
    id TEXT PRIMARY KEY, createdBy TEXT NOT NULL REFERENCES members(id), neighborhood TEXT NOT NULL,
    interestedPeople INTEGER NOT NULL, potentialLeader TEXT NOT NULL, status TEXT NOT NULL
  );
  CREATE TABLE audit (
    id TEXT PRIMARY KEY, actorId TEXT NOT NULL REFERENCES members(id), action TEXT NOT NULL, target TEXT NOT NULL, createdAt TEXT NOT NULL
  );
  CREATE TABLE sessions (hash TEXT PRIMARY KEY, memberId TEXT NOT NULL REFERENCES members(id), expiresAt INTEGER NOT NULL);
  CREATE INDEX session_member ON sessions(memberId);
  CREATE TABLE password_resets (hash TEXT PRIMARY KEY, memberId TEXT NOT NULL UNIQUE REFERENCES members(id), expiresAt INTEGER NOT NULL);
  CREATE TABLE rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expiresAt INTEGER NOT NULL);
  CREATE INDEX rate_limit_expiry ON rate_limits(expiresAt);`,
  `CREATE TABLE oauth_accounts (
    provider TEXT NOT NULL, subject TEXT NOT NULL, memberId TEXT NOT NULL REFERENCES members(id),
    PRIMARY KEY(provider,subject), UNIQUE(provider,memberId)
  );
  CREATE TABLE google_attempts (
    stateHash TEXT PRIMARY KEY, bindingHash TEXT NOT NULL, nonce TEXT NOT NULL, verifier TEXT NOT NULL,
    nextPath TEXT NOT NULL, expiresAt INTEGER NOT NULL, linkingMemberId TEXT REFERENCES members(id), linkingSessionHash TEXT
  );
  CREATE INDEX google_attempt_expiry ON google_attempts(expiresAt);
  UPDATE members SET approved=1 WHERE approved=0 AND json_array_length(roles)=1 AND json_extract(roles,'$[0]')='member_common';`,
  activityMigration,
  activityRepairMigration,
  activityStateRepairMigration,
  commerceMigration,
  cellHierarchyMigration,
  landingMigration,
  ministryHierarchyMigration,
  `CREATE TABLE IF NOT EXISTS enterprise_comments (id TEXT PRIMARY KEY, enterpriseId TEXT NOT NULL REFERENCES enterprises(id), memberId TEXT NOT NULL REFERENCES members(id), body TEXT NOT NULL, createdAt TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0); CREATE INDEX IF NOT EXISTS enterprise_comments_business ON enterprise_comments(enterpriseId,createdAt);`,
  `CREATE TABLE IF NOT EXISTS event_comments (id TEXT PRIMARY KEY,eventId TEXT NOT NULL REFERENCES act_events(id),memberId TEXT NOT NULL REFERENCES members(id),body TEXT NOT NULL,createdAt TEXT NOT NULL,archived INTEGER NOT NULL DEFAULT 0); CREATE INDEX IF NOT EXISTS event_comments_event ON event_comments(eventId,createdAt);`,
  `CREATE TABLE IF NOT EXISTS entrepreneur_requests (memberId TEXT PRIMARY KEY REFERENCES members(id), status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected')), createdAt TEXT NOT NULL);`,
  `ALTER TABLE enterprises ADD COLUMN imageUrl TEXT NOT NULL DEFAULT ''; ALTER TABLE store_products ADD COLUMN imageUrl TEXT NOT NULL DEFAULT ''; ALTER TABLE act_events ADD COLUMN imageUrl TEXT NOT NULL DEFAULT '';`,
  `CREATE TABLE member_onboarding (memberId TEXT PRIMARY KEY REFERENCES members(id), completedAt TEXT NOT NULL);`,
  `ALTER TABLE act_events ADD COLUMN creatorId TEXT REFERENCES members(id); ALTER TABLE act_events ADD COLUMN responsibleId TEXT REFERENCES members(id); CREATE INDEX event_responsible ON act_events(responsibleId);`,
  `CREATE TABLE family_links (
    id TEXT PRIMARY KEY,memberId TEXT NOT NULL REFERENCES members(id),relativeId TEXT NOT NULL REFERENCES members(id),
    relationship TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('pending','accepted','rejected','cancelled')),
    requestedBy TEXT NOT NULL REFERENCES members(id),createdAt TEXT NOT NULL,respondedAt TEXT,CHECK(memberId<>relativeId)
  ); CREATE UNIQUE INDEX family_links_active_pair ON family_links(min(memberId,relativeId),max(memberId,relativeId)) WHERE status IN ('pending','accepted');
  CREATE INDEX family_links_recipient ON family_links(relativeId);`,
  `CREATE TABLE member_preregistrations (
    memberId TEXT PRIMARY KEY REFERENCES members(id), createdAt TEXT NOT NULL, completedAt TEXT
  );
  CREATE TABLE cell_import_rows (
    fingerprint TEXT PRIMARY KEY, cellId TEXT NOT NULL REFERENCES cells(id), memberId TEXT NOT NULL REFERENCES members(id), createdAt TEXT NOT NULL
  );`,
  `ALTER TABLE cells ADD COLUMN postalCode TEXT NOT NULL DEFAULT '';
  CREATE TABLE cell_additional_leaders(cellId TEXT NOT NULL REFERENCES cells(id),memberId TEXT NOT NULL REFERENCES members(id),PRIMARY KEY(cellId,memberId));
  CREATE TABLE ministry_additional_leaders(ministryId TEXT NOT NULL REFERENCES act_ministries(id),memberId TEXT NOT NULL REFERENCES members(id),PRIMARY KEY(ministryId,memberId));
  CREATE TABLE cell_merge_aliases(sourceId TEXT PRIMARY KEY REFERENCES cells(id),targetId TEXT REFERENCES cells(id));
  CREATE TABLE ministry_import_directory(nameKey TEXT PRIMARY KEY,name TEXT NOT NULL,profile TEXT NOT NULL,ministryId TEXT REFERENCES act_ministries(id),pendingLeaders TEXT NOT NULL DEFAULT '[]');`,
  `ALTER TABLE ebd_lessons ADD COLUMN attendanceCode TEXT NOT NULL DEFAULT '0000' CHECK(length(attendanceCode)=4 AND attendanceCode NOT GLOB '*[^0-9]*');
  UPDATE ebd_lessons SET attendanceCode=printf('%04d',abs(random()%10000));`,
  `CREATE TABLE ebd_class_teachers(classId TEXT NOT NULL REFERENCES ebd_classes(id),memberId TEXT NOT NULL REFERENCES members(id),PRIMARY KEY(classId,memberId));
  ALTER TABLE ebd_materials ADD COLUMN lessonId TEXT REFERENCES ebd_lessons(id);
  ALTER TABLE ebd_materials ADD COLUMN description TEXT NOT NULL DEFAULT '';`,
];

let connection: DatabaseSync | undefined;

export function database() {
  if (connection) return connection;
  const path = process.env.COMMUNITY_DB_PATH || resolve("data/community.sqlite");
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path);
  try {
    db.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; BEGIN IMMEDIATE");
    const version = Number(db.prepare("PRAGMA user_version").get()?.user_version);
    if (version > migrations.length) throw new Error("Versão do banco incompatível com esta aplicação.");
    for (let index = version; index < migrations.length; index++) {
      db.exec(migrations[index]);
      db.exec(`PRAGMA user_version=${index + 1}`);
    }
    db.exec("COMMIT");
    connection = db;
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export function closeDatabase() {
  connection?.close();
  connection = undefined;
}

export function one<T>(sql: string, ...params: SQLInputValue[]) {
  const row = database().prepare(sql).get(...params);
  return row ? { ...row } as T : undefined;
}
export function all<T>(sql: string, ...params: SQLInputValue[]) {
  return database().prepare(sql).all(...params).map(row => ({ ...row }) as T);
}
export function run(sql: string, ...params: SQLInputValue[]) {
  return database().prepare(sql).run(...params);
}
export function transaction<T>(work: () => T, mode: "read" | "write" = "write"): T {
  const db = database();
  db.exec(mode === "write" ? "BEGIN IMMEDIATE" : "BEGIN");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
