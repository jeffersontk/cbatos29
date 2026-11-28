import { redirect } from "next/navigation";
import { getAuthSession } from "@/lib/auth/server";
import { getLandingDocument } from "@/lib/server/landing";
import LandingManagementClient from "@/components/landing/LandingManagementClient";

export default async function LandingManagementPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login");
  if (!session.roles.includes("admin")) redirect("/dashboard");
  return <LandingManagementClient initialData={getLandingDocument()} />;
}
