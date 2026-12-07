import { getBroadcastDocument,requireBroadcastAccess,saveBroadcast } from "@/lib/server/landing";
import { CommunityError } from "@/lib/server/validation";
import { checkWrite,credential,failure,headers,readLimited } from "../landing/_http";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET() {
  try {return Response.json({data:getBroadcastDocument(await credential())},{headers});} catch(error){return failure(error);}
}
export async function PUT(request:Request) {
  try {
    const token=await credential();requireBroadcastAccess(token);
    checkWrite(request,"application/json");
    const bytes=await readLimited(request,64*1024);
    let input:unknown;
    try {input=JSON.parse(bytes.toString("utf8"));} catch {throw new CommunityError("JSON inválido.");}
    return Response.json({data:saveBroadcast(token!,input),message:"Transmissão publicada."},{headers});
  } catch(error){return failure(error);}
}
