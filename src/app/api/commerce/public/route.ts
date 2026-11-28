import { getPublicCommerceSnapshot } from "@/lib/server/commerce";
import { commerceFailure, headers } from "../_http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET() {
  try {
    return Response.json({ data: getPublicCommerceSnapshot() }, { headers });
  } catch (error) {
    return commerceFailure(error);
  }
}
