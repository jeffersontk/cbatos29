import {getOnboarding,completeOnboarding} from "@/lib/server/onboarding";
import {CommunityError} from "@/lib/server/validation";
import {credential,checkWrite,readLimited,headers,failure} from "../activities/_http";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET() {
  try {return Response.json({data:getOnboarding(await credential())},{headers});}
  catch(error){return failure(error);}
}
export async function POST(request:Request) {
  try {
    const token=await credential();
    checkWrite(request,"application/json");
    const bytes=await readLimited(request,16*1024);
    let input:unknown;
    try{input=JSON.parse(bytes.toString("utf8"));}catch{throw new CommunityError("Dados inválidos.");}
    return Response.json({data:completeOnboarding(token,input),message:"Informações salvas. A liderança revisará os vínculos solicitados."},{headers});
  }catch(error){return failure(error);}
}
