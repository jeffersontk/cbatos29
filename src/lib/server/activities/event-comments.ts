import { randomUUID } from "node:crypto";
import { all, one, run } from "../db";
import type { Actor } from "../records";
import { field, requireAccess, valid } from "../validation";
import { activeSelf, identifier, now, type Input } from "./shared";

export function eventCommentAction(actor: Actor, action: string, input: Input) {
  if (action !== "event.comment" && action !== "event.comment.remove") return undefined;
  activeSelf(actor);
  if (action === "event.comment.remove") {
    const comment = one<{memberId:string}>("SELECT memberId FROM event_comments WHERE id=? AND archived=0", identifier(input.id));
    requireAccess(comment && (actor.admin || comment.memberId===actor.id));
    run("UPDATE event_comments SET archived=1 WHERE id=?", identifier(input.id));
    return identifier(input.id);
  }
  const eventId = identifier(input.eventId);
  const event = one<{status:string;endAt:string}>("SELECT status,endAt FROM act_events WHERE id=?",eventId);
  requireAccess(event?.status === "published");
  valid(Date.parse(event.endAt)<=Date.now(), "Os comentários serão liberados após o encerramento do evento.");
  valid(all("SELECT id FROM event_comments WHERE memberId=? AND createdAt>?",actor.id,new Date(Date.now()-60000).toISOString()).length<5,"Aguarde um minuto antes de enviar mais comentários.");
  const body = field(input.body,"comentário",true,1000);
  const id=randomUUID();
  run("INSERT INTO event_comments(id,eventId,memberId,body,createdAt) VALUES(?,?,?,?,?)",id,eventId,actor.id,body,now());
  return id;
}
