import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import PublicDirectory from "@/components/PublicDirectory";
import {getPublicActivitySnapshot} from "@/lib/server/activities";
export const dynamic="force-dynamic";
export default async function EbdPage(){
 const data=await getPublicActivitySnapshot();
 const items=data.classes.filter(item=>!item.archived).map(item=>({id:item.id,name:item.name,description:item.description,neighborhood:item.room,leaders:item.teacherName||"Professor a definir",detail:`${Math.max(0,item.capacity-item.enrolled)} vagas`,href:`/member/ebd/${encodeURIComponent(item.id)}`}));
 return <><Navigation/><PublicDirectory title="Turmas da EBD" description="Conheça as turmas disponíveis e acompanhe seus estudos pelo portal." items={items}/><Footer/></>;
}
