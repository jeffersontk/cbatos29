import { DatabaseSync, backup } from "node:sqlite";
import { copyFileSync, existsSync, mkdirSync, writeFileSync, chmodSync, lstatSync, realpathSync } from "node:fs";
import { join, relative, resolve, isAbsolute } from "node:path";
import { randomUUID } from "node:crypto";

export async function backupCommunity(sourceInput: string, materialInput: string, destinationInput: string) {
  const source = resolve(sourceInput), materials = resolve(materialInput), destinationRoot = resolve(destinationInput);
  if (!existsSync(source)) throw new Error("O banco de origem ainda não foi inicializado.");
  const preflight = new DatabaseSync(source, { readOnly: true });
  preflight.close();
  const withinMaterials = relative(materials, destinationRoot);
  if (!withinMaterials || (!withinMaterials.startsWith("..") && !isAbsolute(withinMaterials))) throw new Error("O destino do backup não pode ficar dentro da pasta de materiais.");
  const directory = join(destinationRoot, `community-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}`);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const guard = new DatabaseSync(source);
  let committed = false;
  let locked = false;
  try {
    guard.exec("PRAGMA busy_timeout=5000; BEGIN IMMEDIATE");
    locked = true;
    const materialRoot = existsSync(materials) ? realpathSync(materials) : materials;
    const live = guard.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='ebd_materials'").get()
      ? guard.prepare("SELECT id,bytes FROM ebd_materials WHERE deleted=0").all() : [];
    for (const row of live) {
        if (typeof row.id !== "string" || !/^[a-f\d-]{36}$/i.test(row.id)) throw new Error("Identificador de material inválido no banco.");
        const file = join(materialRoot, row.id);
        if (!existsSync(file)) throw new Error("Material ausente: o pacote de backup não pode ser considerado completo.");
        const info = lstatSync(file);
        if (!info.isFile() || info.isSymbolicLink() || info.size !== Number(row.bytes)) throw new Error("Material inconsistente: confira os arquivos antes de criar o backup.");
    }
    const reader = new DatabaseSync(source, { readOnly: true });
    try { await backup(reader, join(directory, "community.sqlite")); }
    finally { reader.close(); }
    chmodSync(join(directory, "community.sqlite"), 0o600);
    mkdirSync(join(directory, "materials"), { mode: 0o700 });
    for (const row of live) {
      const destination = join(directory, "materials", String(row.id));
      copyFileSync(join(materialRoot, String(row.id)), destination);
      chmodSync(destination, 0o600);
    }
    writeFileSync(join(directory, "manifest.json"), JSON.stringify({ complete: true, createdAt: new Date().toISOString(), database: "community.sqlite", materials: "materials" }, null, 2), { mode: 0o600 });
    guard.exec("COMMIT");
    committed = true;
    return directory;
  } finally {
    if (locked && !committed) guard.exec("ROLLBACK");
    guard.close();
  }
}
