import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { SCHEMA } from "./schema";

let database: Database.Database | null = null;

export function databasePath(): string {
  return path.resolve(process.env.HH_DATABASE_PATH ?? path.join(process.cwd(), "data", "hardware-hunter.sqlite"));
}

export function openDatabase(filename = databasePath()): Database.Database {
  if (filename !== ":memory:") mkdirSync(path.dirname(filename), { recursive: true });
  const db = new Database(filename);
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 10000");
  if (filename !== ":memory:") db.pragma("journal_mode = WAL");
  db.exec(SCHEMA);
  const columns = db.prepare("PRAGMA table_info(advertisements)").all() as Array<{ name: string }>;
  if (!columns.some((column) => column.name === "neighbourhood")) {
    db.exec("ALTER TABLE advertisements ADD COLUMN neighbourhood TEXT");
  }
  return db;
}

export function getDb(): Database.Database {
  if (!database) database = openDatabase();
  return database;
}

export function setDbForTests(db: Database.Database): void {
  database = db;
}
