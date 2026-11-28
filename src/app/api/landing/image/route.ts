import { MAX_LANDING_IMAGE_BYTES, requireLandingAdmin, uploadLandingImage } from "@/lib/server/landing";
import { CommunityError, valid } from "@/lib/server/validation";
import { checkWrite, credential, failure, headers, readLimited } from "../_http";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:Request) {
  try {
    const token=await credential();requireLandingAdmin(token);
    checkWrite(request,"multipart/form-data");
    const bytes=await readLimited(request,MAX_LANDING_IMAGE_BYTES+64*1024);
    let data:FormData;
    try {data=await new Response(bytes,{headers:{"Content-Type":request.headers.get("content-type")!}}).formData();}
    catch {throw new CommunityError("Formulário de imagem inválido.");}
    const file=data.get("file");valid(file instanceof File,"Selecione uma imagem.");
    if(file.size>MAX_LANDING_IMAGE_BYTES) throw new CommunityError("A imagem deve ter até 10 MB.",413);
    return Response.json(await uploadLandingImage(token!,new Uint8Array(await file.arrayBuffer()),file.type),{headers});
  } catch(error) {return failure(error);}
}
