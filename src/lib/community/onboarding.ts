export interface MemberOnboardingData {
  memberId?:string;
  canComplete?:boolean;
  eligibilityMessage?:string;
  registration?:{name:string;email:string;phone:string;neighborhood:string};
  completed:boolean;
  ministries:Array<{id:string;name:string}>;
  cells:Array<{id:string;name:string;neighborhood:string;leaders:string}>;
  currentCellId:string|null;
  pendingCellId:string|null;
  selectedMinistryIds:string[];
}

export function filterOnboardingOptions<T extends {name:string;neighborhood?:string;leaders?:string}>(options:T[], query:string):T[] {
  const normalize = (value:string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
  const term = normalize(query);
  return options.filter(option => normalize([option.name, option.neighborhood, option.leaders].filter(Boolean).join(" ")).includes(term));
}
