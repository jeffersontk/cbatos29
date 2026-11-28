import { checkWrite, headers, readLimited } from "../activities/_http";
import { CommunityError, object } from "@/lib/server/validation";

export { credential, headers, options } from "../activities/_http";
export async function commerceBody(request: Request) {
  checkWrite(request, "application/json");
  const bytes = await readLimited(request, 64 * 1024);
  let json: unknown;
  try {
    json = JSON.parse(bytes.toString("utf8"));
  } catch {
    throw new CommunityError("JSON inválido.");
  }
  return object(json);
}
export function commerceFailure(error: unknown) {
  if (error instanceof CommunityError)
    return Response.json({ error: error.message }, { status: error.status, headers });
  console.error("Falha na loja.", error instanceof Error ? error.name : "Erro");
  return Response.json({ error: "Falha interna ao processar a solicitação." }, { status: 500, headers });
}
