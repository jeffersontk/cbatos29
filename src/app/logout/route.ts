import { NextResponse, type NextRequest } from "next/server";

import { AUTH_COOKIE_NAME } from "@/lib/auth/session";
import { revokeSession } from "@/lib/server/auth";

export function GET() {
  return NextResponse.json({ message: "Use o botão Sair para encerrar a sessão." }, { status: 405, headers: { Allow: "POST" } });
}

export function POST(request: NextRequest) {
  const allowedOrigin = new URL(process.env.APP_BASE_URL || request.url).origin;
  if (request.headers.get("origin") !== allowedOrigin) {
    return NextResponse.json({ message: "Origem da solicitação inválida." }, { status: 403 });
  }
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (token) revokeSession(token);
  const response = NextResponse.redirect(new URL("/", process.env.APP_BASE_URL || request.url), 303);
  response.cookies.delete(AUTH_COOKIE_NAME);

  return response;
}
