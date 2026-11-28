import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME } from "@/lib/auth/session";
import { checkout } from "@/lib/server/commerce";
import { commerceBody, commerceFailure, headers } from "../_http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const input = await commerceBody(request);
    const cookie = (await cookies()).get(AUTH_COOKIE_NAME);
    return Response.json(checkout(cookie?.value ?? null, input), { headers, status: 201 });
  } catch (error) {
    return commerceFailure(error);
  }
}
