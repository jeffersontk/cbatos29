export const cellHierarchyMigration = `
CREATE TABLE cell_networks(id TEXT PRIMARY KEY,name TEXT NOT NULL UNIQUE COLLATE NOCASE,color TEXT NOT NULL CHECK(color IN ('blue','yellow','red')));
CREATE TABLE cell_network_coordinators(networkId TEXT NOT NULL REFERENCES cell_networks(id),memberId TEXT NOT NULL REFERENCES members(id),PRIMARY KEY(networkId,memberId));
CREATE INDEX coordinator_member ON cell_network_coordinators(memberId);
ALTER TABLE cells ADD COLUMN networkId TEXT REFERENCES cell_networks(id);
ALTER TABLE cells ADD COLUMN coLeaderId TEXT REFERENCES members(id);
CREATE INDEX cell_network ON cells(networkId);
CREATE INDEX cell_co_leader ON cells(coLeaderId);
`;
