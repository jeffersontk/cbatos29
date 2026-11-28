import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME } from "@/lib/auth/session";
import { CommunityError } from "@/lib/server/validation";

export const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
export function failure(error: unknown) {
  if (error instanceof CommunityError)
    return Response.json({ error: error.message }, { status: error.status, headers });
  console.error("Falha ao processar atividade.", error instanceof Error ? error.name : "Erro");
  return Response.json({ error: "Falha interna ao processar a atividade." }, { status: 500, headers });
}
export async function credential() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) throw new CommunityError("Entre para continuar.", 401);
  return token;
}
export function options(request: Request) {
  const query = new URL(request.url).searchParams;
  return {
    view: query.get("view") === "member" ? ("member" as const) : undefined,
    range: { from: query.get("from"), to: query.get("to") },
  };
}
export function checkWrite(request: Request, type: string) {
  if (request.headers.get("origin") !== new URL(process.env.APP_BASE_URL || request.url).origin)
    throw new CommunityError("Origem da solicitação inválida.", 403);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== type)
    throw new CommunityError("Tipo de conteúdo inválido.", 415);
}
export async function readLimited(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit) throw new CommunityError("Envio muito grande.", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new CommunityError("Envie os dados.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const item = await reader.read();
    if (item.done) break;
    size += item.value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new CommunityError("Envio muito grande.", 413);
    }
    chunks.push(item.value);
  }
  return Buffer.concat(chunks);
}
