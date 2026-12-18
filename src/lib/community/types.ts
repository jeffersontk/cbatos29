import type { CommunityFamilyLink } from "./family-links";
import type { Member, FamilyMember } from "../platform/types";
import type { AppUserRole } from "../auth/session";

export interface CommunityMember extends Member {
  approved: boolean;
  archived: boolean;
  roles: AppUserRole[];
  cellId: string | null;
  churchMember?: boolean;
  entrepreneurVerified?: boolean;
}
export interface CommunityCell {
  additionalLeaderIds?: string[];
  postalCode?: string;
  coLeaderId?: string | null;
  networkId?: string | null;
  networkName?: string;
  id: string;
  name: string;
  neighborhood: string;
  leaders: string;
  leaderId: string | null;
  schedule: string;
  focus: string;
  capacity: number;
  archived: boolean;
  members: number;
  familyCount: number;
  vacancies: number;
}
export interface CommunityFamily extends FamilyMember { memberId: string }
export interface CellJoinRequest {
  id: string;
  memberId: string;
  memberName: string;
  cellId: string;
  cellName: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}
export interface ExpansionRequest {
  id: string;
  neighborhood: string;
  interestedPeople: number;
  potentialLeader: string;
  status: string;
}
export interface ProfileChange {
  id: string;
  memberId: string;
  memberName: string;
  email: string;
  status: "pending" | "approved" | "rejected";
}
export interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  createdAt: string;
}
export interface CommunitySnapshot {
  familyLinks?: CommunityFamilyLink[];
  cellParticipants?: Array<{id:string;name:string;cellId:string;isLeader:boolean}>;
  canManageOwnCells?: boolean;
  cellLeaderCandidates?:Array<{id:string;name:string;email?:string}>;
  networks?: CellNetwork[];
  cellLeadership?: {canCreateCells:boolean;canAssignLeaders:boolean;canManageNetworks:boolean;managedCellIds:string[]};
  members: CommunityMember[];
  cells: CommunityCell[];
  family: CommunityFamily[];
  requests: CellJoinRequest[];
  expansionRequests: ExpansionRequest[];
  profileChanges: ProfileChange[];
  audit: AuditEntry[];
}
export interface CellNetwork {
  id:string;name:string;color:"blue"|"yellow"|"red";
  coordinatorIds:string[];coordinatorNames:string[];
}
export type CommunityAction =
  | "network.save"
  | "member.save" | "member.archive" | "member.approve" | "member.import"
  | "profile.save" | "profile.review"
  | "family.save" | "family.delete" | "family.link.request" | "family.link.respond" | "family.link.remove"
  | "cell.save" | "cell.archive" | "cell.assign"
  | "cell.request" | "cell.review" | "expansion.save";
