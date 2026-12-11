"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { setAuthSession } from "@/lib/auth/server";
import { resolveRedirectPath, type AppSession } from "@/lib/auth/session";
import { authenticate, registerAccount, requestPasswordReset, resetPassword } from "@/lib/server/auth";

export type AuthFormState = { status: "idle" | "error" | "success"; message?: string };
const value = (data: FormData, key: string) => String(data.get(key) ?? "").trim();

async function sameOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin) return false;
  try { return new URL(origin).host === h.get("host"); } catch { return false; }
}

function authError(error: unknown): AuthFormState {
  const candidate = error as { status?: number; statusCode?: number; message?: string };
  const status = candidate?.status ?? candidate?.statusCode;
  return { status: "error", message: status && status >= 400 && status < 500
    ? candidate.message : "Não foi possível concluir. Verifique os dados e tente novamente." };
}

async function enter(session: AppSession, data: FormData): Promise<never> {
  await setAuthSession(session);
  redirect(resolveRedirectPath(session, data.get("next")));
}

export async function loginAction(_: AuthFormState, data: FormData): Promise<AuthFormState> {
  if (!(await sameOrigin())) return { status: "error", message: "Origem da solicitação inválida." };
  let session: AppSession | null;
  try { session = await authenticate(value(data, "email"), String(data.get("password") ?? "")); }
  catch (error) { return authError(error); }
  if (!session) return { status: "error", message: "E-mail ou senha inválidos." };
  return enter(session, data);
}

export async function requestMemberAccessAction(_: AuthFormState, data: FormData): Promise<AuthFormState> {
  if (!(await sameOrigin())) return { status: "error", message: "Origem da solicitação inválida." };
  if (data.get("password") !== data.get("passwordConfirmation")) return { status: "error", message: "As senhas precisam ser iguais." };
  let session: AppSession;
  try {
    session = await registerAccount({ name: value(data, "name"), email: value(data, "email"), phone: value(data, "phone"), neighborhood: value(data, "neighborhood"), password: String(data.get("password") ?? "") });
  } catch (error) { return authError(error); }
  return enter(session, data);
}

export async function forgotPasswordAction(_: AuthFormState, data: FormData): Promise<AuthFormState> {
  if (!(await sameOrigin())) return { status: "error", message: "Origem da solicitação inválida." };
  try { await requestPasswordReset(value(data, "email"), value(data, "next")); }
  catch { return { status: "error", message: "Não foi possível enviar a solicitação agora. Tente novamente mais tarde." }; }
  return { status: "success", message: "Se houver uma conta ativa com esse e-mail, você receberá um link para definir sua senha. Confira também a pasta de spam." };
}

export async function resetPasswordAction(_: AuthFormState, data: FormData): Promise<AuthFormState> {
  if (!(await sameOrigin())) return { status: "error", message: "Origem da solicitação inválida." };
  if (data.get("password") !== data.get("passwordConfirmation")) return { status: "error", message: "As senhas precisam ser iguais." };
  try { await resetPassword(value(data, "token"), String(data.get("password") ?? "")); }
  catch (error) { return authError(error); }
  return { status: "success", message: "Senha definida. Entre com seu e-mail e a nova senha." };
}
