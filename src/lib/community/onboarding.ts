export interface MemberOnboardingData {
  completed:boolean;
  ministries:Array<{id:string;name:string}>;
  cells:Array<{id:string;name:string;neighborhood:string;leaders:string}>;
  currentCellId:string|null;
  pendingCellId:string|null;
  selectedMinistryIds:string[];
}
