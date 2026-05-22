import { randomUUID } from "node:crypto";
import { ensureSchema } from "@/lib/db";
import { categoryOrFallback, cleanText, fingerprint, noteTerms, preserveTimeContext, usableText } from "@/lib/text";
import type { Category, Extraction, VoraEdge, VoraGraph, VoraNote, VoraTask } from "@/lib/vora-types";

type NoteRow = {
  id: string;
  text: string;
  category: string;
  created_at: Date;
};

type TaskRow = NoteRow & {
  completed: boolean;
  completed_at: Date | null;
};

export async function saveCapture(transcript: string, extraction: Extraction) {
  const text = cleanText(transcript);
  if (!usableText(text)) {
    throw new Error("Capture did not contain readable text.");
  }

  const sql = await ensureSchema();
  const noteCategory = noteCategoryFrom(extraction);
  await sql`
    insert into vora_notes (id, text, category, fingerprint)
    values (${randomUUID()}, ${text}, ${noteCategory}, ${fingerprint(text)})
    on conflict (fingerprint) do nothing
  `;

  const tasks = Array.from(
    new Map(
      extraction.tasks
        .map((task) => preserveTimeContext(task, text))
        .filter(usableText)
        .map((task) => [fingerprint(task), task]),
    ).values(),
  );

  await Promise.all(
    tasks.map((task) =>
      sql`
        insert into vora_tasks (id, text, category, fingerprint)
        values (${randomUUID()}, ${task}, ${noteCategory}, ${fingerprint(task)})
        on conflict (fingerprint) do nothing
      `,
    ),
  );
}

export async function getGraph(): Promise<VoraGraph> {
  const sql = await ensureSchema();
  const [notes, tasks] = await Promise.all([
    sql<NoteRow[]>`select id, text, category, created_at from vora_notes order by created_at desc limit 120`,
    sql<TaskRow[]>`
      select id, text, category, completed, created_at, completed_at
      from vora_tasks
      order by completed asc, created_at desc
      limit 160
    `,
  ]);

  const mappedNotes = notes.map(mapNote);
  return {
    notes: mappedNotes,
    tasks: tasks.map(mapTask),
    edges: relatedEdges(mappedNotes),
  };
}

export async function completeTask(id: string, completed: boolean) {
  const sql = await ensureSchema();
  const rows = await sql<TaskRow[]>`
    update vora_tasks
    set completed = ${completed}, completed_at = ${completed ? new Date() : null}
    where id = ${id}
    returning id, text, category, completed, created_at, completed_at
  `;
  return rows[0] ? mapTask(rows[0]) : null;
}

export async function deleteTask(id: string) {
  const sql = await ensureSchema();
  const rows = await sql`delete from vora_tasks where id = ${id} returning id`;
  return rows.length > 0;
}

export async function deleteNote(id: string) {
  const sql = await ensureSchema();
  const rows = await sql`delete from vora_notes where id = ${id} returning id`;
  return rows.length > 0;
}

function mapNote(row: NoteRow): VoraNote {
  return {
    id: row.id,
    text: row.text,
    category: categoryOrFallback(row.category),
    createdAt: row.created_at.toISOString(),
  };
}

function mapTask(row: TaskRow): VoraTask {
  return {
    id: row.id,
    text: row.text,
    category: categoryOrFallback(row.category),
    completed: row.completed,
    createdAt: row.created_at.toISOString(),
    completedAt: row.completed_at?.toISOString() || null,
  };
}

function noteCategoryFrom(extraction: Extraction): Category {
  return categoryOrFallback(extraction.notes[0]?.category);
}

function relatedEdges(notes: VoraNote[]) {
  const edges: VoraEdge[] = [];
  for (let index = 0; index < notes.length; index += 1) {
    for (let related = index + 1; related < notes.length; related += 1) {
      const relation = noteRelation(notes[index], notes[related]);
      if (relation) {
        edges.push({
          id: `note-edge-${notes[index].id}-${notes[related].id}`,
          source: `note-${notes[index].id}`,
          target: `note-${notes[related].id}`,
          label: relation,
        });
      }
    }
  }
  return edges.slice(0, 90);
}

function noteRelation(first: VoraNote, second: VoraNote) {
  if (first.category === second.category && first.category !== "Uncategorized") {
    return first.category;
  }

  const firstTerms = new Set(noteTerms(first.text));
  const shared = noteTerms(second.text).filter((term) => firstTerms.has(term));
  return shared.slice(0, 2).join(", ");
}
