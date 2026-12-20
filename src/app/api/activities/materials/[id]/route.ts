import { downloadMaterial } from "@/lib/server/activities";
import { credential, failure, headers } from "../../_http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const file = downloadMaterial(await credential(), (await context.params).id);
    const name = encodeURIComponent(file.name).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16));
    return new Response(file.bytes, {
      headers: {
        ...headers,
        "Content-Type": file.mime,
        "Content-Length": String(file.bytes.length),
        "Content-Disposition": `${new URL(_request.url).searchParams.get('preview')==='1'?'inline':'attachment'}; filename*=UTF-8''${name}`,
        "Content-Security-Policy": "sandbox",
      },
    });
  } catch (error) {
    return failure(error);
  }
}
