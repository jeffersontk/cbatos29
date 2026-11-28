import { getLandingDocument, requireLandingAdmin, saveLanding } from "@/lib/server/landing";
import { CommunityError } from "@/lib/server/validation";
import { checkWrite, credential, failure, headers, readLimited } from "./_http";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET() {
  try { requireLandingAdmin(await credential());return Response.json({data:getLandingDocument()},{headers}); }
  catch(error) { return failure(error); }
}
export async function PUT(request:Request) {
  try {
    const token=await credential();requireLandingAdmin(token);
    checkWrite(request,"application/json");
    const bytes=await readLimited(request,128*1024);
    let input:unknown;
    try {input=JSON.parse(bytes.toString("utf8"));} catch {throw new CommunityError("JSON inválido.");}
    return Response.json({data:saveLanding(token!,input),message:"Página publicada com sucesso."},{headers});
  } catch(error) {return failure(error);}
}
