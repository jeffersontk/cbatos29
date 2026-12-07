export const ministryHierarchyMigration = `
ALTER TABLE act_ministries ADD COLUMN subLeaderId TEXT REFERENCES members(id);
CREATE TABLE ministry_groups (
 id TEXT PRIMARY KEY, ministryId TEXT NOT NULL REFERENCES act_ministries(id),
 name TEXT NOT NULL, leaderId TEXT NOT NULL REFERENCES members(id), archived INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX ministry_groups_ministry ON ministry_groups(ministryId);
CREATE TABLE ministry_group_members (
 groupId TEXT NOT NULL REFERENCES ministry_groups(id), memberId TEXT NOT NULL REFERENCES members(id), PRIMARY KEY(groupId,memberId)
);
ALTER TABLE ministry_assignments ADD COLUMN groupId TEXT REFERENCES ministry_groups(id);
CREATE INDEX ministry_assignments_group ON ministry_assignments(groupId);
CREATE TRIGGER ministry_groups_deactivate_volunteer AFTER UPDATE OF active ON ministry_volunteers WHEN NEW.active=0 BEGIN
 DELETE FROM ministry_group_members WHERE memberId=NEW.memberId AND groupId IN (SELECT id FROM ministry_groups WHERE ministryId=NEW.ministryId);
END;
`;
