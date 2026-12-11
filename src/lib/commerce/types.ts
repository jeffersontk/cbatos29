export interface StoreProduct {
  imageUrl?: string;
  id: string; name: string; description: string; category: string; priceCents: number;
  stock: number; archived: boolean; preorderEnabled: boolean; preorderRules: string;
  preorderDeadline: string | null; preorderCapacity: number; preorderReserved: number;
  preorderLeadDays: number; preorderMinQty: number; preorderMaxQty: number; rulesVersion: number;
}
export type CartLine = { kind: "product"; productId: string; mode: "stock" | "preorder"; quantity: number; acceptedRulesVersion?: number }
  | { kind: "event"; eventId: string; quantity: 1 };
export interface StoreOrderItem {
  id: string; orderId: string; kind: "product" | "event"; productId: string | null; eventId: string | null;
  name: string; mode: "stock" | "preorder" | "ticket"; quantity: number; unitPriceCents: number;
  rulesSnapshot: string; estimatedPickupAt: string | null;
}
export interface StoreOrder {
  id: string; code: string; memberId: string | null; customerName: string; customerEmail: string; customerPhone: string;
  notes: string; totalCents: number; status: "requested" | "confirmed" | "preparing" | "ready" | "collected" | "cancelled";
  createdAt: string; pickupInstructions: string; pickupCode: string; items: StoreOrderItem[];
}
export interface CommerceEvent {
  imageUrl?: string;
  id: string; title: string; description: string; location: string; startAt: string; endAt: string;
  capacity: number; available: number; admission: "free" | "paid_public" | "paid_members"; priceCents: number;
}
export interface CommerceTicket {
  id: string; orderId: string; eventId: string; eventTitle: string; participantName: string;
  memberId: string | null; status: "reserved" | "confirmed" | "cancelled"; confirmationCode: string;
  checkedInAt: string | null;
}
export interface Enterprise {
  imageUrl?: string;
  id: string; ownerId: string; ownerName: string; name: string; category: string;
  description: string; phone: string; email: string; website: string; instagram: string;
  neighborhood: string; status: "draft" | "published" | "archived"; updatedAt: string;
}
export interface EnterpriseComment {id:string; enterpriseId:string; authorName:string; body:string; createdAt:string; canDelete:boolean}
export interface CommerceViewer {
  id: string; churchMember: boolean; entrepreneurVerified: boolean; canManageStore: boolean;
  canManageEvents: boolean; admin: boolean; entrepreneurRequestStatus?: "pending" | "approved" | "rejected";
}
export interface VerificationPerson { id: string; name: string; email: string; churchMember: boolean; entrepreneurVerified: boolean }
export interface CommerceSnapshot {
  products: StoreProduct[]; orders: StoreOrder[]; events: CommerceEvent[]; tickets: CommerceTicket[];
  enterpriseComments?: EnterpriseComment[];
  entrepreneurRequests?: { memberId: string; name: string; email: string; createdAt: string }[];
  enterprises: Enterprise[]; ownEnterprises: Enterprise[]; people: VerificationPerson[];
  viewer: CommerceViewer | null; pickupLocation: string;
}
export type CommerceAction = "product.save" | "product.archive" | "order.update" | "order.cancel"
  | "entrepreneur.request" | "entrepreneur.review" | "ticket.checkin" | "enterprise.save" | "enterprise.archive" | "membership.verify" | "enterprise.comment" | "enterprise.comment.remove";
export interface CheckoutInput {
  receiptToken?: string; requestId: string; name: string; email: string; phone: string; notes: string; items: CartLine[];
}
export interface OrderReceipt { order: StoreOrder; tickets: CommerceTicket[] }
export interface CheckoutResult extends OrderReceipt { accessToken: string; message: string }
export interface CommerceResponse { data: CommerceSnapshot; message: string }
