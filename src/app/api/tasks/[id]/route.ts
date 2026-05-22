import { apiError } from "@/lib/api-error";
import { completeTask, deleteTask } from "@/lib/vora-store";

export const runtime = "nodejs";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { completed } = (await request.json()) as { completed?: boolean };
    const task = await completeTask((await params).id, Boolean(completed));
    return task ? Response.json(task) : Response.json({ error: "Task not found." }, { status: 404 });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const deleted = await deleteTask((await params).id);
    return deleted ? new Response(null, { status: 204 }) : Response.json({ error: "Task not found." }, { status: 404 });
  } catch (error) {
    return apiError(error);
  }
}
