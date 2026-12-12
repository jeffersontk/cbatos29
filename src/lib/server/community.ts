import {requestFamilyLink,respondFamilyLink,removeFamilyLink} from "./family-links";

import { randomUUID } from "node:crypto";

import type { AppSession } from "../auth/session";

import { resolveSession } from "./auth";

import { archiveCell, assignCell, requestCell, reviewCell, saveCell, saveExpansion } from "./cells";

import { run, transaction } from "./db";

import { archiveMember, deleteFamily, importMembers, reviewProfile, saveFamily, saveMember, saveProfile, type ImportReport } from "./members";

import { actorFor, findMember, snapshot } from "./records";

import { saveNetwork } from "./cell-networks";

import { boolean, CommunityError, field, object, requireAccess, valid } from "./validation";



export { getPublicCells } from "./records";



export function getCommunitySnapshot(session: AppSession, view?: "member") {

  return transaction(() => snapshot(actorFor(session), view), "read");

}



export function executeCommunityAction(credential: AppSession | string, action: string, payload: unknown, view?: "member") {

  const input = object(payload);

  const id = () => field(input.id, "identificador", true);

  return transaction(() => {

    const session = typeof credential === "string" ? resolveSession(credential) : credential;

    if (!session) throw new CommunityError("Entre para continuar.", 401);

    const actor = actorFor(session);

    let target: string;

    let report: ImportReport | undefined;

    let message = "Alteração salva.";

    switch (action) {

      case "network.save":

        target=saveNetwork(actor,object(input.network));

        break;

      case "member.save":

        target = saveMember(actor, object(input.member));

        break;

      case "member.archive":

        target = archiveMember(actor, id(), boolean(input.archived));

        break;

      case "member.approve": {

        requireAccess(actor.admin);

        const member = findMember(id());

        valid(!member.archived, "Restaure o cadastro antes de aprová-lo.");

        run("UPDATE members SET approved=1 WHERE id=?", member.id);

        target = member.id;

        message = "Cadastro aprovado.";

        break;

      }

      case "member.import":

        report = importMembers(actor, input.rows);

        target = String(report.importedCount);

        message = `${report.importedCount} cadastro(s) importado(s). ${report.skippedCount} linha(s) ignorada(s).`;

        break;

      case "profile.save":

        target = saveProfile(actor, object(input.profile));

        message = "Perfil atualizado.";

        break;

      case "profile.review":

        target = reviewProfile(actor, id(), boolean(input.approved));

        break;

      case "family.link.request":

        target=requestFamilyLink(actor,input); message="Solicitação enviada para confirmação."; break;

      case "family.link.respond":

        target=respondFamilyLink(actor,input); message=input.accept?"Vínculo familiar confirmado.":"Solicitação recusada."; break;

      case "family.link.remove":

        target=removeFamilyLink(actor,input); message="Vínculo removido. Nenhum cadastro foi excluído."; break;

      case "family.save":

        target = saveFamily(actor, object(input.family), input.memberId);

        break;

      case "family.delete":

        target = deleteFamily(actor, id());

        break;

      case "cell.save":

        target = saveCell(actor, object(input.cell));

        break;

      case "cell.archive":

        target = archiveCell(actor, id(), boolean(input.archived));

        break;

      case "cell.assign":

        target = assignCell(actor, field(input.memberId, "membro", true), input.cellId);

        break;

      case "cell.request":

        target = requestCell(actor, field(input.cellId, "célula", true));

        message = "Solicitação enviada à liderança.";

        break;

      case "cell.review":

        target = reviewCell(actor, id(), boolean(input.approved));

        break;

      case "expansion.save":

        target = saveExpansion(actor, object(input.request));

        break;

      default:

        throw new CommunityError("Operação desconhecida.");

    }

    run("INSERT INTO audit VALUES(?,?,?,?,?)", randomUUID(), actor.id, action, target, new Date().toISOString());

    return { data: snapshot(actorFor(session), view), message, report };

  });

}
