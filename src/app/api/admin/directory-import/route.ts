import {reconcileDirectory} from "@/lib/server/directory-import";
import {CommunityError} from "@/lib/server/validation";
import {credential,checkWrite,readLimited,headers,failure} from "../../activities/_http";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 try{const token=await credential();checkWrite(request,"application/json");const bytes=await readLimited(request,1024*1024);let input:unknown;try{input=JSON.parse(bytes.toString("utf8"));}catch{throw new CommunityError("Dados inválidos.");}return Response.json({report:reconcileDirectory(token,input)},{headers});}catch(error){return failure(error);}
}
