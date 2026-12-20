import type { ActivityResponse } from "../../activities/types";
import { one, run, transaction } from "../db";
import { CommunityError, object } from "../validation";
import { calendarAction, type ActivityRange } from "./calendar";
import { ebdAction } from "./ebd";
import { eventCommentAction } from "./event-comments";
import { eventAction } from "./events";
import { deleteMaterial, removeStoredMaterial } from "./materials";
import { ministryAction } from "./ministry";
import { audit, currentActor, identifier, type Credential } from "./shared";
import { activitySnapshot } from "./snapshot";

export type { ActivityRange } from "./calendar";
export { uploadMaterial, downloadMaterial } from "./materials";
export function getActivitySnapshot(credential: Credential, view?: "member", range?: ActivityRange) {
  return transaction(() => activitySnapshot(currentActor(credential), view, range), "read");
}
export function getPublicActivitySnapshot(range?: ActivityRange) {
  return transaction(() => activitySnapshot(undefined, undefined, range), "read");
}
export function executeActivityAction(
  credential: Credential,
  action: string,
  payload: unknown,
  view?: "member",
  range?: ActivityRange,
): ActivityResponse {
  const p = object(payload);
  // Commit the attempt separately: a rejected check-in must not undo its counter.
  if(action==='lesson.checkin')transaction(()=>{
    const actor=currentActor(credential),key='ebd-checkin-'+actor.id,now=Date.now();
    run('DELETE FROM rate_limits WHERE key=? AND expiresAt<=?',key,now);
    if((one<{count:number}>('SELECT count FROM rate_limits WHERE key=?',key)?.count??0)>=6)throw new CommunityError('Muitas tentativas. Aguarde um minuto antes de tentar novamente.',429);
    run('INSERT INTO rate_limits(key,count,expiresAt) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1',key,now+60000);
  });
  let deleted: string | undefined;
  const result = transaction(() => {
    const actor = currentActor(credential);
    const target =
      action === "material.delete"
        ? (deleted = deleteMaterial(actor, identifier(p.id)))
        : (ebdAction(actor, action, p) ??
          ministryAction(actor, action, p) ??
          eventCommentAction(actor, action, p) ??
          eventAction(actor, action, p) ??
          calendarAction(actor, action, p));
    if (!target) throw new CommunityError("Operação desconhecida.");
    audit(actor, action, target);
    return { data: activitySnapshot(actor, view, range), message: "Alteração salva." };
  });
  if (deleted) removeStoredMaterial(deleted);
  return result;
}
