import { apiError } from "@/lib/api-error";
import { extractCapture } from "@/lib/groq";
import { cleanText } from "@/lib/text";
import { saveCapture } from "@/lib/vora-store";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { text?: string };
    const transcript = cleanText(body.text);
    await saveCapture(transcript, await extractCapture(transcript));
    return Response.json({ transcript });
  } catch (error) {
    return apiError(error);
  }
}
