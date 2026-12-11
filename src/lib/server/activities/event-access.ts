import type { EventRecord } from "../../activities/types";
import type { Actor } from "../records";
import { all } from "../db";
import { eventManager } from "./shared";
export function canManageEvent(actor: Actor, event: Pick<EventRecord, "responsibleId">) {
  return actor.admin || (eventManager(actor) && event.responsibleId === actor.id);
}
export function managedEventIds(actor: Actor): string[] {
  return all<{id:string;responsibleId:string|null}>("SELECT id,responsibleId FROM act_events")
    .filter(event => canManageEvent(actor,event)).map(event => event.id);
}
