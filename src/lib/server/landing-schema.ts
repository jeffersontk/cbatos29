export const landingMigration = `
CREATE TABLE landing_settings (
  id INTEGER PRIMARY KEY CHECK(id=1), settings TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK(revision>0), updatedAt TEXT NOT NULL,
  updatedBy TEXT NOT NULL REFERENCES members(id)
);
CREATE TABLE landing_images (
  id TEXT PRIMARY KEY, mime TEXT NOT NULL, bytes BLOB NOT NULL, createdAt TEXT NOT NULL
);`;
