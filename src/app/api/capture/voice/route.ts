import { apiError } from "@/lib/api-error";
import { extractCapture, transcribeAudio } from "@/lib/groq";
import { saveCapture } from "@/lib/vora-store";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const audio = form.get("audio");
    if (!(audio instanceof File) || audio.size === 0) {
      throw new Error("Audio capture is empty.");
    }

    const transcript = await transcribeAudio(audio);
    await saveCapture(transcript, await extractCapture(transcript));
    return Response.json({ transcript });
  } catch (error) {
    return apiError(error);
  }
}
