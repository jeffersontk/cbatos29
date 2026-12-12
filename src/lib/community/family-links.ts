export const familyRelationships = ['Cônjuge','Filho(a)','Pai/mãe','Irmão(ã)','Avô/avó','Neto(a)','Outro familiar'] as const;
export type FamilyRelationship = typeof familyRelationships[number];
export type FamilyCandidate = {id:string;name:string};
export type FamilyLinkAction = 'family.link.request'|'family.link.respond'|'family.link.remove';
export type FamilyLinkPayload = {memberId?:string;relativeId?:string;relationship?:FamilyRelationship;id?:string;accept?:boolean};
export interface CommunityFamilyLink {
  id:string;memberId:string;memberName:string;relativeId:string;relativeName:string;
  relationship:FamilyRelationship;status:'pending'|'accepted'|'rejected'|'cancelled';createdAt:string;respondedAt?:string|null;
}
export function reverseFamilyRelationship(value:FamilyRelationship):FamilyRelationship {
  const pairs:Partial<Record<FamilyRelationship,FamilyRelationship>>={'Filho(a)':'Pai/mãe','Pai/mãe':'Filho(a)','Avô/avó':'Neto(a)','Neto(a)':'Avô/avó'};
  return pairs[value]??value;
}
