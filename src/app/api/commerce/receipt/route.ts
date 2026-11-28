import { getOrderReceipt } from "@/lib/server/commerce";
import { commerceFailure, headers } from "../_http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  try {
    return Response.json(getOrderReceipt(request.headers.get("X-Order-Token") ?? ""), { headers });
  } catch (error) {
    return commerceFailure(error);
  }
}
