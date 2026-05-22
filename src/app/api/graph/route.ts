import { apiError } from "@/lib/api-error";
import { getGraph } from "@/lib/vora-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await getGraph());
  } catch (error) {
    return apiError(error);
  }
}
