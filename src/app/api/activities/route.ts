import { executeActivityAction, getActivitySnapshot } from "@/lib/server/activities";
import { CommunityError, field, object } from "@/lib/server/validation";
import { checkWrite, credential, failure, headers, options, readLimited } from "./_http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const { view, range } = options(request);
    return Response.json({ data: getActivitySnapshot(await credential(), view, range) }, { headers });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    const token = await credential();
    checkWrite(request, "application/json");
    const bytes = await readLimited(request, 1024 * 1024);
    let json: unknown;
    try {
      json = JSON.parse(bytes.toString("utf8"));
    } catch {
      throw new CommunityError("JSON inválido.");
    }
    const p = object(json),
      { view, range } = options(request);
    return Response.json(executeActivityAction(token, field(p.action, "ação", true), p.payload, view, range), {
      headers,
    });
  } catch (error) {
    return failure(error);
  }
}
