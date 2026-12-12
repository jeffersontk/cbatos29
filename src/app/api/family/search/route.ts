import { AUTH_COOKIE_NAME } from "@/lib/auth/session";
import { cookies } from "next/headers";
import { searchFamilyCandidates } from "@/lib/server/family-links";
import { CommunityError, object } from "@/lib/server/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const maxBytes = 2048;
const headers = { "Cache-Control": "private, no-store" };

function failure(error: unknown) {
  if (error instanceof CommunityError) return Response.json({ error: error.message }, { status: error.status, headers });
  console.error("Falha interna ao acessar a comunidade.", error instanceof Error ? error.name : "Erro");
  return Response.json({ error: "Falha interna ao processar os dados." }, { status: 500, headers });
}
async function readJson(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new CommunityError("Envie os dados em JSON.", 415);
  }
  if (Number(request.headers.get("content-length")) > maxBytes) throw new CommunityError("Arquivo muito grande.", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new CommunityError("Envie os dados da operação.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new CommunityError("Arquivo muito grande.", 413);
    }
    chunks.push(value);
  }
  try {
    return object(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  } catch {
    throw new CommunityError("JSON inválido.");
  }
}
export async function POST(request: Request) {
  try {
    const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
    if (!token) throw new CommunityError("Entre para continuar.", 401);
    const allowedOrigin = new URL(process.env.APP_BASE_URL || request.url).origin;
    if (request.headers.get("origin") !== allowedOrigin) throw new CommunityError("Origem da solicitação inválida.", 403);
    const body = await readJson(request);
    const result = { data: { candidates: searchFamilyCandidates(token, body) } };
    return Response.json(result, { headers });
  } catch (error) {
    return failure(error);
  }
}
