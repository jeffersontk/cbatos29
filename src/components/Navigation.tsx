import { getAuthSession } from "@/lib/auth/server";
import NavigationClient, { type NavigationProps } from "./NavigationClient";

export default async function Navigation(props: Omit<NavigationProps, "authenticated" | "session">) {
  const session = await getAuthSession();
  return <NavigationClient {...props} session={session} />;
}
