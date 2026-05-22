import postgres, { type Sql } from "postgres";

const globalDb = globalThis as typeof globalThis & {
  voraSql?: Sql;
  voraSchema?: Promise<void>;
};

export class DatabaseNotReadyError extends Error {
  constructor() {
    super("DATABASE_URL is not configured.");
  }
}

export function getSql() {
  if (!process.env.DATABASE_URL) {
    throw new DatabaseNotReadyError();
  }

  if (!globalDb.voraSql) {
    globalDb.voraSql = postgres(process.env.DATABASE_URL, {
      max: 3,
      idle_timeout: 20,
      connect_timeout: 15,
      prepare: false,
    });
  }

  return globalDb.voraSql;
}

export async function ensureSchema() {
  const sql = getSql();
  if (!globalDb.voraSchema) {
    globalDb.voraSchema = createSchema(sql);
  }
  await globalDb.voraSchema;
  return sql;
}

async function createSchema(sql: Sql) {
  await sql`
    create table if not exists vora_notes (
      id uuid primary key,
      text text not null,
      category text not null,
      fingerprint text not null unique,
      created_at timestamptz not null default now()
    )
  `;
  await sql`
    create table if not exists vora_tasks (
      id uuid primary key,
      text text not null,
      category text not null,
      fingerprint text not null unique,
      completed boolean not null default false,
      created_at timestamptz not null default now(),
      completed_at timestamptz
    )
  `;
  await sql`create index if not exists vora_notes_created_idx on vora_notes (created_at desc)`;
  await sql`create index if not exists vora_tasks_created_idx on vora_tasks (completed, created_at desc)`;
}
