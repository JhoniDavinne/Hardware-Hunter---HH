import { Pool, types, type QueryResultRow } from "pg";
import { SCHEMA } from "./schema.ts";

types.setTypeParser(20, (value) => Number(value));

let pool: Pool | null = null;
let initialization: Promise<void> | null = null;

export function getDb(): Pool {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL não configurada para PostgreSQL.");
  pool = new Pool({
    connectionString,
    ssl: process.env.PGSSLMODE === "disable" ? false : { rejectUnauthorized: false },
    max: Number(process.env.PGPOOL_MAX ?? 5),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
  return pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(sql: string, values: unknown[] = []) {
  const placeholders: string[] = [];
  const statement = sql.replace(/\?/g, () => {
    placeholders.push(`$${placeholders.length + 1}`);
    return placeholders.at(-1)!;
  });
  return getDb().query<T>(statement, values);
}

export async function initializeDatabase(): Promise<void> {
  if (!initialization) {
    initialization = (async () => {
      await getDb().query(SCHEMA);
      await getDb().query("ALTER TABLE advertisements ADD COLUMN IF NOT EXISTS neighbourhood TEXT");
    })().catch((error: unknown) => {
      initialization = null;
      throw error;
    });
  }
  await initialization;
}

export async function closeDatabase(): Promise<void> {
  if (pool) await pool.end();
  pool = null;
  initialization = null;
}

export function setDbForTests(_db: unknown): void {
  throw new Error("Os testes precisam de um PostgreSQL configurado em DATABASE_URL.");
}
