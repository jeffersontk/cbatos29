import { randomUUID } from "node:crypto";
import { closeSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import type { EbdMaterial } from "../../activities/types";
import { run, transaction } from "../db";
import type { Actor } from "../records";
import { CommunityError, field, requireAccess, valid } from "../validation";
import { classManager, classRow, enrolled } from "./ebd";
import { audit, currentActor, getRow, identifier, now, teacher, type Credential } from "./shared";
import { activitySnapshot } from "./snapshot";
import type { ActivityRange } from "./calendar";

export const MAX_MATERIAL_BYTES = 10 * 1024 * 1024;
const dir = () =>
  process.env.ACTIVITY_MATERIALS_DIR ||
  join(dirname(resolve(process.env.COMMUNITY_DB_PATH || "data/community.sqlite")), "materials");
const formats: Record<string, { mime: string; signature?: number[] }> = {
  ".pdf": { mime: "application/pdf", signature: [37, 80, 68, 70, 45] },
  ".png": { mime: "image/png", signature: [137, 80, 78, 71, 13, 10, 26, 10] },
  ".jpg": { mime: "image/jpeg", signature: [255, 216, 255] },
  ".jpeg": { mime: "image/jpeg", signature: [255, 216, 255] },
  ".txt": { mime: "text/plain" },
};
type MaterialFile = { name: string; type: string; bytes: Uint8Array };
function validateFile(file: MaterialFile) {
  const name = field(file.name, "nome do arquivo", true, 180);
  valid(!/[\\/:*?"<>|\x00-\x1f\x7f]/.test(name) && !name.startsWith("."), "Nome de arquivo inválido.");
  valid(file.bytes.length > 0 && file.bytes.length <= MAX_MATERIAL_BYTES, "O arquivo deve ter até 10 MiB.");
  const format = formats[extname(name).toLowerCase()];
  valid(format && file.type.toLowerCase() === format.mime, "Extensão ou tipo de arquivo inválido.");
  if (format.signature)
    valid(
      format.signature.every((b, i) => file.bytes[i] === b),
      "O conteúdo não corresponde ao tipo do arquivo.",
    );
  else {
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(file.bytes);
    } catch {
      throw new CommunityError("Arquivo de texto inválido.");
    }
    valid(!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text), "Arquivo de texto inválido.");
  }
  return { name, mime: format.mime };
}
function stored(id: string) {
  valid(/^[a-f\d-]{36}$/i.test(id), "Material inválido.");
  return join(dir(), id);
}
export function removeStoredMaterial(id: string) {
  try {
    unlinkSync(stored(id));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT")
      console.error("Não foi possível remover o arquivo de material desativado.");
  }
}
export function uploadMaterial(
  credential: Credential,
  classId: string,
  file: MaterialFile,
  view?: "member",
  range?: ActivityRange,
  metadata?: {lessonId?: string;description?: string},
) {
  const id = randomUUID();
  let written = false;
  try {
    return transaction(() => {
      const actor = currentActor(credential),
        group = classRow(identifier(classId));
      classManager(actor, group);
      valid(!group.archived, "Turma arquivada.");
      const lessonId=metadata?.lessonId?identifier(metadata.lessonId):null;
      if(lessonId){const lesson=getRow<{classId:string;cancelled:number}>('ebd_lessons',lessonId);valid(lesson.classId===group.id&&!lesson.cancelled,'Selecione uma aula ativa desta turma.');}
      const description=field(metadata?.description??'','descrição',false,1000);
      const { name, mime } = validateFile(file);
      mkdirSync(dir(), { recursive: true, mode: 0o700 });
      const descriptor = openSync(stored(id), "wx", 0o600);
      written = true;
      try {
        writeFileSync(descriptor, file.bytes);
      } finally {
        closeSync(descriptor);
      }
      run(
        "INSERT INTO ebd_materials(id,classId,name,mime,bytes,createdAt,lessonId,description) VALUES(?,?,?,?,?,?,?,?)",
        id,
        group.id,
        name,
        mime,
        file.bytes.length,
        now(),
        lessonId,
        description,
      );
      audit(actor, "material.upload", id);
      return { data: activitySnapshot(actor, view, range), message: "Material enviado." };
    });
  } catch (error) {
    if (written) removeStoredMaterial(id);
    throw error;
  }
}
export function deleteMaterial(actor: Actor, id: string) {
  const file = getRow<EbdMaterial & { deleted: number }>("ebd_materials", id);
  classManager(actor, classRow(file.classId));
  valid(!file.deleted, "Material indisponível.");
  run("UPDATE ebd_materials SET deleted=1 WHERE id=?", id);
  return id;
}
export function downloadMaterial(credential: Credential, id: string) {
  return transaction(() => {
    const actor = currentActor(credential),
      file = getRow<EbdMaterial & { deleted: number }>("ebd_materials", identifier(id)),
      group = classRow(file.classId);
    requireAccess(
      !file.deleted && !group.archived && (teacher(actor, group.teacherId, group.id) || enrolled(group.id, actor.id)),
    );
    return { name: file.name, mime: file.mime, bytes: readFileSync(stored(file.id)) };
  }, "read");
}
