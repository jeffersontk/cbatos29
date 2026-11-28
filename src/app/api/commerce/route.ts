import { executeCommerceAction, getCommerceSnapshot } from "@/lib/server/commerce";
import { field } from "@/lib/server/validation";
import { commerceBody, commerceFailure, credential, headers, options } from "./_http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    return Response.json(
      { data: getCommerceSnapshot(await credential(), options(request).view) },
      { headers },
    );
  } catch (error) {
    return commerceFailure(error);
  }
}
export async function POST(request: Request) {
  try {
    const token = await credential(),
      input = await commerceBody(request);
    return Response.json(
      executeCommerceAction(token, field(input.action, "ação", true), input.payload, options(request).view),
      { headers },
    );
  } catch (error) {
    return commerceFailure(error);
  }
}
