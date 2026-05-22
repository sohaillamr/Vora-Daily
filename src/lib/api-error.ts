import { DatabaseNotReadyError } from "@/lib/db";
import { GroqNotReadyError } from "@/lib/groq";

export function apiError(error: unknown) {
  if (error instanceof DatabaseNotReadyError || error instanceof GroqNotReadyError) {
    return Response.json({ error: error.message }, { status: 503 });
  }

  const message = error instanceof Error ? error.message : "Request failed.";
  return Response.json({ error: message }, { status: 400 });
}
