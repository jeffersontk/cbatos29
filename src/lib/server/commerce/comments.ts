import { randomUUID } from "node:crypto";
import { all, one, run } from "../db";
import type { Actor } from "../records";
import { field, requireAccess, valid } from "../validation";
import { identifier, now, type Input } from "../activities/shared";

export function enterpriseComment(actor: Actor, action: string, input: Input) {
  requireAccess(actor.admin || (actor.member.approved && actor.member.churchMember));
  if (action === "enterprise.comment.remove") {
    const comment = one<{memberId:string}>("SELECT memberId FROM enterprise_comments WHERE id=? AND archived=0", identifier(input.id));
    requireAccess(comment && (actor.admin || comment.memberId === actor.id));
    run("UPDATE enterprise_comments SET archived=1 WHERE id=?", identifier(input.id));
    return identifier(input.id);
  }
  const enterpriseId = identifier(input.enterpriseId);
  requireAccess(one(`SELECT 1 FROM enterprises e JOIN members m ON m.id=e.ownerId WHERE e.id=? AND e.status='published' AND m.archived=0 AND m.churchMember=1 AND m.entrepreneurVerified=1`, enterpriseId));
  valid(all("SELECT id FROM enterprise_comments WHERE memberId=? AND createdAt>?", actor.id, new Date(Date.now()-60000).toISOString()).length < 5, "Aguarde um minuto antes de enviar mais comentários.");
  const body = field(input.body, "comentário", true, 1000);
  const id = randomUUID();
  run("INSERT INTO enterprise_comments(id,enterpriseId,memberId,body,createdAt) VALUES(?,?,?,?,?)", id,enterpriseId,actor.id,body,now());
  return id;
}
