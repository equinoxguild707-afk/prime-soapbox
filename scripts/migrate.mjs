#!/usr/bin/env node
/**
 * Standalone migration runner: node scripts/migrate.mjs
 * Applies db/migrations/*.sql to the database at DATABASE_PATH
 * (default ./data/soapbox.db). Idempotent — safe to run any number of times.
 */
import Database from "better-sqlite3";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const dbPath = isAbsolute(process.env.DATABASE_PATH || "")
  ? process.env.DATABASE_PATH
  : join(repoRoot, process.env.DATABASE_PATH || "./data/soapbox.db");
const migrationsDir = join(repoRoot, "db", "migrations");

mkdirSync(dirname(dbPath), { recursive: true });
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`CREATE TABLE IF NOT EXISTS _migrations (
  name TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);`);

const applied = new Set(
  db.prepare("SELECT name FROM _migrations").all().map((r) => r.name)
);
const files = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();
const record = db.prepare("INSERT INTO _migrations (name, applied_at) VALUES (?, ?)");
let count = 0;
for (const file of files) {
  if (applied.has(file)) continue;
  const sql = readFileSync(join(migrationsDir, file), "utf8");
  db.transaction(() => {
    db.exec(sql);
    record.run(file, new Date().toISOString());
  })();
  console.log(`applied ${file}`);
  count++;
}
console.log(count === 0 ? "database already up to date" : `applied ${count} migration(s)`);
console.log(`database: ${dbPath}`);
db.close();
