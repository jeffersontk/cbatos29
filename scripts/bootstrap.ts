import { bootstrapAdmin } from "../src/lib/server/auth";
import { closeDatabase } from "../src/lib/server/db";

try {
  bootstrapAdmin();
  console.log("A conta administrativa está cadastrada.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Falha no cadastro administrativo.");
  process.exitCode = 1;
} finally {
  closeDatabase();
}
