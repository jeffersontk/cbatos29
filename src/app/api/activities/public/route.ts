import { getPublicActivitySnapshot } from "@/lib/server/activities";
import { failure, headers, options } from "../_http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  try {
    return Response.json({ data: getPublicActivitySnapshot(options(request).range) }, { headers });
  } catch (error) {
    return failure(error);
  }
}
