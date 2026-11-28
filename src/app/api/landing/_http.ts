import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME } from "@/lib/auth/session";
import { CommunityError } from "@/lib/server/validation";
export { checkWrite, readLimited } from "../activities/_http";
export const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
export async function credential() { return (await cookies()).get(AUTH_COOKIE_NAME)?.value; }
export function failure(error:unknown) {
  if(error instanceof CommunityError) return Response.json({error:error.message},{status:error.status,headers});
  console.error("Falha ao processar landing.",error instanceof Error?error.name:"Erro");
  return Response.json({error:"Falha interna ao processar a página."},{status:500,headers});
}
