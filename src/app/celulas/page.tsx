import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import PublicDirectory from "@/components/PublicDirectory";
import {getPublicCells} from "@/lib/server/records";
export const dynamic="force-dynamic";
export default function CellsPage(){
 const items=getPublicCells().map(cell=>({id:cell.id,name:cell.name,description:cell.focus,neighborhood:cell.neighborhood,leaders:cell.leaders,detail:`${cell.schedule} · ${Math.max(0,cell.vacancies)} vagas`,href:`/member/celulas?cell=${encodeURIComponent(cell.id)}`}));
 return <><Navigation/><PublicDirectory title="Células da igreja" description="Encontre uma célula e solicite sua participação. A liderança confere o vínculo." items={items}/><Footer/></>;
}
