import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

if (process.env.NODE_ENV === "production") {
  console.error("A caixa local de e-mail está disponível apenas em desenvolvimento.");
  process.exitCode = 1;
} else {
  const directory = process.env.MAIL_OUTBOX_DIR || join("data", "mail-outbox");
  const files = existsSync(directory) ? readdirSync(directory).filter(file => file.endsWith(".json")) : [];
  if (!files.length) console.log("Nenhuma mensagem na caixa local.");
  for (const file of files) {
    const mail = JSON.parse(readFileSync(join(directory, file), "utf8")) as { to: string; subject: string; url: string };
    console.log(mail.to, mail.subject, mail.url);
  }
}
