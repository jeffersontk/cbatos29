export const pageSizes = [10,25,50] as const;

export function paginate<T>(items:readonly T[],requestedPage:number,requestedSize:number) {
  const pageSize=pageSizes.includes(requestedSize as typeof pageSizes[number])?requestedSize:10;
  const total=items.length;
  const pages=Math.max(1,Math.ceil(total/pageSize));
  const page=Math.min(pages,Math.max(1,Number.isFinite(requestedPage)?Math.floor(requestedPage):1));
  const offset=(page-1)*pageSize;
  return {items:items.slice(offset,offset+pageSize),page,pageSize,pages,total,start:total?offset+1:0,end:Math.min(offset+pageSize,total)};
}
