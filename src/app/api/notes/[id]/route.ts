import { apiError } from "@/lib/api-error";
import { deleteNote } from "@/lib/vora-store";

export const runtime = "nodejs";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const deleted = await deleteNote((await params).id);
    return deleted ? new Response(null, { status: 204 }) : Response.json({ error: "Note not found." }, { status: 404 });
  } catch (error) {
    return apiError(error);
  }
}
