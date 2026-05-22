import { categoryOrFallback, cleanText } from "@/lib/text";
import type { Extraction } from "@/lib/vora-types";

const mindModel = process.env.GROQ_MIND_MODEL || "llama-3.1-8b-instant";
const transcriptionModel = process.env.GROQ_TRANSCRIPTION_MODEL || "whisper-large-v3";

export class GroqNotReadyError extends Error {
  constructor(key: string) {
    super(`${key} is not configured.`);
  }
}

export async function transcribeAudio(audio: File) {
  const apiKey = process.env.GROQ_TRANSCRIPTION_API_KEY || process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new GroqNotReadyError("GROQ_TRANSCRIPTION_API_KEY");
  }

  const form = new FormData();
  form.append("file", audio);
  form.append("model", transcriptionModel);
  form.append("language", "ar");
  form.append(
    "prompt",
    "Transcribe exactly. Keep Egyptian Arabic dialect as spoken. Do not translate. Keep English words when the speaker uses them.",
  );

  const response = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });

  if (!response.ok) {
    throw new Error(`Transcription failed with status ${response.status}.`);
  }

  const payload = (await response.json()) as { text?: string };
  return cleanText(payload.text);
}

export async function extractCapture(text: string): Promise<Extraction> {
  const apiKey = process.env.GROQ_MIND_API_KEY || process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new GroqNotReadyError("GROQ_MIND_API_KEY");
  }

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: mindModel,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You extract tasks from speech without translating, polishing, or dropping time context. Return compact JSON only.",
        },
        {
          role: "user",
          content: prompt(text),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Extraction failed with status ${response.status}.`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content || "{}";
  const json = JSON.parse(stripFence(content)) as {
    tasks?: unknown[];
    notes?: Array<{ category?: unknown; description?: unknown }>;
  };

  return {
    tasks: uniqueText(json.tasks),
    notes: (json.notes || [])
      .map((note) => ({
        category: categoryOrFallback(note.category),
        description: cleanText(note.description),
      }))
      .filter((note) => note.description),
  };
}

function prompt(text: string) {
  return `Extract actionable tasks and categorize the note from this Arabic, Egyptian Arabic, or English transcript.
Return only JSON with this exact shape:
{"tasks":["..."],"notes":[{"category":"Work|Urgent|Personal|Insight","description":"..."}]}

Rules:
- Keep Egyptian Arabic and English words in the same language the user used.
- Preserve time context in both tasks and notes: بكرا, النهارده, دلوقتي, الساعة, today, tomorrow, clock times, and similar phrases.
- A task must keep the shortest spoken span that still preserves the full action and its time context.
- Do not produce duplicate tasks.
- Work covers calls, meetings, clients, projects, presentations, reports, deadlines, study deliverables, and office work.
- Urgent covers now, today, deadlines, critical, important, and explicitly urgent captures.
- Personal covers health, home, family, friends, appointments, shopping, and habits.
- Insight covers ideas, observations, and reflections that are not tasks.

Transcript:
${text}`;
}

function stripFence(text: string) {
  return cleanText(text).replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
}

function uniqueText(values: unknown[] | undefined) {
  return Array.from(
    new Set(
      (values || [])
        .map((value) => cleanText(value))
        .filter(Boolean),
    ),
  );
}
