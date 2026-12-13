import { getLandingImage } from "@/lib/server/landing";
import { credential, failure, headers } from "../../_http";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(_request:Request,context:{params:Promise<{id:string}>}) {
  try {
    const {id}=await context.params;
    const image=getLandingImage(id,await credential());
    return new Response(new Uint8Array(image.bytes),{headers:{...headers,"Cache-Control":image.published ? "public, max-age=0, s-maxage=300, must-revalidate" : "private, no-store","Content-Type":image.mime,"Content-Length":String(image.bytes.byteLength)}});
  } catch(error) {return failure(error);}
}
