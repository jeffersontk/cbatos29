import {importCellLeaders} from "@/lib/server/cell-import";
import {resolveSession} from "@/lib/server/auth";
import {actorFor} from "@/lib/server/records";
import {one} from "@/lib/server/db";
import {googleConfigured} from "@/lib/server/google";
import {CommunityError,requireAccess} from "@/lib/server/validation";
import {credential,checkWrite,readLimited,headers,failure} from "../../activities/_http";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:Request) {
  try {
    const token=await credential();
    checkWrite(request,"application/json");
    const bytes=await readLimited(request,1024*1024);
    let input:unknown;
    try{input=JSON.parse(bytes.toString("utf8"));}catch{throw new CommunityError("Dados inválidos.");}
    return Response.json({report:importCellLeaders(token,input)},{headers});
  }catch(error){return failure(error);}
}

export async function GET() {
  try {
    const session=resolveSession(await credential());
    if(!session)throw new CommunityError("Entre para continuar.",401);
    requireAccess(actorFor(session).admin);
    return Response.json({status:{
      importedCells:one<{n:number}>("SELECT count(*) n FROM cell_import_rows")!.n,
      pendingRegistrations:one<{n:number}>("SELECT count(*) n FROM member_preregistrations WHERE completedAt IS NULL")!.n,
      completedRegistrations:one<{n:number}>("SELECT count(*) n FROM member_preregistrations WHERE completedAt IS NOT NULL")!.n,
      recoveryEmailConfigured:!!process.env.MAIL_WEBHOOK_URL,
      googleConfigured:googleConfigured(),
    }},{headers});
  }catch(error){return failure(error);}
}
