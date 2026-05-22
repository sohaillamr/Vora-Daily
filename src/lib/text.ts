import type { Category } from "@/lib/vora-types";

const temporalTerms = [
  "today",
  "tomorrow",
  "tonight",
  "morning",
  "afternoon",
  "evening",
  "am",
  "pm",
  "بكرا",
  "باكر",
  "النهارده",
  "النهاردة",
  "اليوم",
  "الليلة",
  "الليله",
  "دلوقتي",
  "الساعة",
  "صبح",
  "بالليل",
  "بعدين",
  "الاسبوع",
];

const relationStopWords = new Set([
  "the",
  "and",
  "for",
  "with",
  "this",
  "that",
  "from",
  "about",
  "note",
  "task",
  "من",
  "في",
  "على",
  "عن",
  "الى",
  "إلى",
  "مع",
  "هذا",
  "هذه",
  "ذلك",
  "اللي",
  "انا",
  "ان",
  "إن",
  "و",
  "او",
  "أو",
]);

export function cleanText(text: unknown) {
  return String(text ?? "")
    .replace(/\u0000/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function fingerprint(text: string) {
  return cleanText(text)
    .toLocaleLowerCase()
    .normalize("NFKD")
    .replace(/[\u064B-\u065F]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[\p{P}\p{S}\s]/gu, "");
}

export function usableText(text: string) {
  const clean = cleanText(text);
  const letters = Array.from(clean).filter((char) => /\p{L}/u.test(char)).length;
  const questionMarks = Array.from(clean).filter((char) => char === "?").length;
  return clean.length > 0 && !clean.includes("\uFFFD") && !(questionMarks >= 4 && questionMarks >= letters);
}

export function preserveTimeContext(task: string, source: string) {
  const cleanTask = cleanText(task);
  const cleanSource = cleanText(source);
  const start = cleanSource.toLocaleLowerCase().indexOf(cleanTask.toLocaleLowerCase());
  if (!cleanTask || !cleanSource || start <= 0 || !hasTimeContext(cleanSource)) {
    return cleanTask;
  }

  const prefix = cleanSource.slice(0, start).trim();
  if (!prefix || prefix.length > 70 || !hasTimeContext(prefix)) {
    return cleanTask;
  }

  return `${prefix} ${cleanTask}`.trim();
}

export function hasTimeContext(text: string) {
  const lower = text.toLocaleLowerCase();
  return temporalTerms.some((term) => lower.includes(term)) || /\b\d{1,2}:\d{2}\b/.test(lower);
}

export function noteTerms(text: string) {
  return cleanText(text)
    .toLocaleLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .map((term) => term.trim())
    .filter((term) => term.length > 2 && !relationStopWords.has(term));
}

export function categoryOrFallback(value: unknown): Category {
  switch (String(value ?? "").trim().toLocaleLowerCase()) {
    case "work":
      return "Work";
    case "urgent":
      return "Urgent";
    case "personal":
      return "Personal";
    case "insight":
      return "Insight";
    default:
      return "Uncategorized";
  }
}
