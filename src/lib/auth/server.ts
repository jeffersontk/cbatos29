import { cookies } from "next/headers";

import { AUTH_COOKIE_NAME, type AppSession } from "@/lib/auth/session";
import { createSession, resolveSession, revokeSession } from "@/lib/server/auth";

export async function getAuthSession() {
  const cookieStore = await cookies();

  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  return token ? resolveSession(token) : null;
}

// Only pass this credential to server-side services; never serialize it into client props.
export async function getAuthToken() {
  return (await cookies()).get(AUTH_COOKIE_NAME)?.value ?? "";
}

export async function setAuthSession(session: AppSession) {
  const cookieStore = await cookies();
  if (!session.memberId) throw new Error("Conta sem identificador.");
  const previous = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (previous) revokeSession(previous);
  cookieStore.set(AUTH_COOKIE_NAME, createSession(session.memberId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
}

export async function clearAuthSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (token) revokeSession(token);
  cookieStore.delete(AUTH_COOKIE_NAME);
}
