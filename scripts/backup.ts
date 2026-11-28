import { resolve, dirname } from "node:path";
import { backupCommunity } from "./backup-library";

async function main() {
  const source = resolve(process.env.COMMUNITY_DB_PATH ?? "data/community.sqlite");
  const materials = resolve(process.env.ACTIVITY_MATERIALS_DIR || resolve(dirname(source), "materials"));
  const destination = await backupCommunity(source, materials, resolve("data/backups"));
  console.log(`Backup completo criado: ${destination}`);
}
main().catch(() => { console.error("Falha no backup. Verifique se o banco já foi inicializado e se há espaço disponível."); process.exitCode = 1; });
