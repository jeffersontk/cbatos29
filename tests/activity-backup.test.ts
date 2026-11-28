import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync, readdirSync, symlinkSync, lstatSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { backupCommunity } from "../scripts/backup-library";

test("backup bundle contains a valid database and the corresponding private material bytes", async () => {
  const temporary = mkdtempSync(join(tmpdir(), "atos29-backup-"));
  try {
    const source = join(temporary, "community.sqlite");
    const materials = join(temporary, "materials");
    mkdirSync(materials);
    const db = new DatabaseSync(source);
    db.exec("PRAGMA journal_mode=WAL; CREATE TABLE material(id TEXT); INSERT INTO material VALUES('file-1');");
    const id = "11111111-1111-4111-8111-111111111111";
    db.exec(`CREATE TABLE ebd_materials(id TEXT,bytes INTEGER,deleted INTEGER); INSERT INTO ebd_materials VALUES('${id}',${Buffer.byteLength("Aula bíblica")},0);`);
    db.close();
    writeFileSync(join(materials, id), "Aula bíblica");
    const bundle = await backupCommunity(source, materials, join(temporary, "backups"));
    const copied = new DatabaseSync(join(bundle, "community.sqlite"), { readOnly: true });
    assert.equal(copied.prepare("PRAGMA integrity_check").get()!.integrity_check, "ok");
    assert.equal(copied.prepare("SELECT id FROM material").get()!.id, "file-1");
    copied.close();
    assert.equal(readFileSync(join(bundle, "materials", id), "utf8"), "Aula bíblica");
    assert.equal(JSON.parse(readFileSync(join(bundle, "manifest.json"), "utf8")).complete, true);
  } finally {
    assert.equal(dirname(resolve(temporary)), resolve(tmpdir()));
    assert.ok(temporary.includes("atos29-backup-"));
    rmSync(temporary, { recursive: true, force: true });
  }
});

test("a symlinked material root is copied as independent bytes, not as a live filesystem link", async () => {
  const temporary = mkdtempSync(join(tmpdir(), "atos29-backup-"));
  try {
    const source = join(temporary, "community.sqlite"), actual = join(temporary, "actual"), alias = join(temporary, "materials");
    const id = "11111111-1111-4111-8111-111111111111";
    mkdirSync(actual);
    writeFileSync(join(actual, id), "bytes");
    symlinkSync(actual, alias, "junction");
    const db = new DatabaseSync(source);
    db.exec(`CREATE TABLE ebd_materials(id TEXT,bytes INTEGER,deleted INTEGER); INSERT INTO ebd_materials VALUES('${id}',5,0);`);
    db.close();
    const bundle = await backupCommunity(source, alias, join(temporary, "backups"));
    assert.equal(lstatSync(join(bundle, "materials")).isSymbolicLink(), false);
    assert.equal(readFileSync(join(bundle, "materials", id), "utf8"), "bytes");
  } finally {
    assert.equal(dirname(resolve(temporary)), resolve(tmpdir()));
    rmSync(temporary, { recursive: true, force: true });
  }
});

test("missing source and missing or truncated live materials never produce a complete backup", async () => {
  const temporary = mkdtempSync(join(tmpdir(), "atos29-backup-"));
  try {
    const source = join(temporary, "community.sqlite");
    const materials = join(temporary, "materials");
    const destination = join(temporary, "backups");
    await assert.rejects(backupCommunity(source, materials, destination));
    assert.equal(existsSync(source), false);
    const db = new DatabaseSync(source);
    db.exec("CREATE TABLE ebd_materials(id TEXT,bytes INTEGER,deleted INTEGER); INSERT INTO ebd_materials VALUES('11111111-1111-4111-8111-111111111111',20,0)");
    db.close();
    await assert.rejects(backupCommunity(source, materials, destination), /material/i);
    mkdirSync(materials);
    writeFileSync(join(materials, "11111111-1111-4111-8111-111111111111"), "short");
    await assert.rejects(backupCommunity(source, materials, destination), /material/i);
    assert.ok(readdirSync(destination).every(name => !existsSync(join(destination, name, "manifest.json"))));
  } finally {
    assert.equal(dirname(resolve(temporary)), resolve(tmpdir()));
    rmSync(temporary, { recursive: true, force: true });
  }
});
