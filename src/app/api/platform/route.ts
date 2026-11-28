import { NextResponse } from "next/server";

import { getAuthSession } from "@/lib/auth/server";
import { getCommunitySnapshot } from "@/lib/server/community";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAuthSession();
  if (!session) return NextResponse.json({ message: "Autenticação necessária." }, { status: 401 });
  return NextResponse.json({ data: getCommunitySnapshot(session) }, { headers: { "Cache-Control": "no-store" } });
}
