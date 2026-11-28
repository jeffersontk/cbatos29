import { Suspense } from "react";
import PasswordRecoveryClient from "@/components/auth/PasswordRecoveryClient";
export const dynamic = "force-dynamic";
export default function ForgotPasswordPage() { return <Suspense fallback={<p>Carregando...</p>}><PasswordRecoveryClient /></Suspense>; }
