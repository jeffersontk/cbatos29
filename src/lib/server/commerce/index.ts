import type { CommerceResponse } from "../../commerce/types";
import { actorFromToken, audit } from "../activities/shared";
import { transaction } from "../db";
import { CommunityError, object } from "../validation";
import { requestEntrepreneur, reviewEntrepreneur, archiveEnterprise, archiveProduct, saveEnterprise, saveProduct, verifyMembership } from "./catalog";
import { cancelOrder, checkinTicket, updateOrder } from "./orders";
import { enterpriseComment } from "./comments";
import { commerceSnapshot } from "./snapshot";

export { checkout, getOrderReceipt } from "./checkout";
export function getCommerceSnapshot(credential: string, view?: "member") {
  return transaction(() => commerceSnapshot(actorFromToken(credential), view), "read");
}
export function getPublicCommerceSnapshot() {
  return transaction(() => commerceSnapshot(), "read");
}
export function executeCommerceAction(
  credential: string,
  action: string,
  payload: unknown,
  view?: "member",
): CommerceResponse {
  return transaction(() => {
    const actor = actorFromToken(credential),
      p = object(payload);
    let target: string;
    switch (action) {
      case "product.save":
        target = saveProduct(actor, object(p.product));
        break;
      case "product.archive":
        target = archiveProduct(actor, p);
        break;
      case "order.update":
        target = updateOrder(actor, p);
        break;
      case "order.cancel":
        target = cancelOrder(actor, p);
        break;
      case "ticket.checkin":
        target = checkinTicket(actor, p);
        break;
      case "enterprise.comment":
      case "enterprise.comment.remove":
        target = enterpriseComment(actor, action, p);
        break;
      case "enterprise.save":
        target = saveEnterprise(actor, object(p.enterprise));
        break;
      case "enterprise.archive":
        target = archiveEnterprise(actor, p);
        break;
      case "entrepreneur.request":
        target = requestEntrepreneur(actor);
        break;
      case "entrepreneur.review":
        target = reviewEntrepreneur(actor, p);
        break;
      case "membership.verify":
        target = verifyMembership(actor, p);
        break;
      default:
        throw new CommunityError("Operação desconhecida.");
    }
    audit(actor, action, target);
    return { data: commerceSnapshot(actorFromToken(credential), view), message: "Alteração salva." };
  });
}
