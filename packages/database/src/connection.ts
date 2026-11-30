import Database from "better-sqlite3";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * SQLite connection + migration runner for Prime Soapbox.
 *
 * Local-development store for the Stage 0/1 slice. The module boundary is
 * deliberately small (getDb + data-access functions in ./data-access) so the
 * store can be swapped for PostgreSQL/Supabase in a later milestone without
 * touching the API routes — only this package changes.
 */

export type Db = Database.Database;

let cached: Db | null = null;
let cachedPath: string | null = null;

/** Locate the repository root by walking up from this file. */
function findRepoRoot(startDir: string): string {
  let dir = startDir;
  for (let i = 0; i < 12; i++) {
    if (existsSync(join(dir, "db", "migrations"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error(`Could not locate repository root (db/migrations) from ${startDir}`);
}

const repoRoot = findRepoRoot(dirname(fileURLToPath(import.meta.url)));

export function getDatabasePath(): string {
  const configured = process.env.DATABASE_PATH || "./data/soapbox.db";
  return isAbsolute(configured) ? configured : join(repoRoot, configured);
}

export function getMigrationsDir(): string {
  return join(repoRoot, "db", "migrations");
}

/** Open (or reuse) the database connection and apply pending migrations. */
export function getDb(): Db {
  const path = getDatabasePath();
  if (cached && cachedPath === path) return cached;
  if (cached) cached.close();
  mkdirSync(dirname(path), { recursive: true });
  cached = new Database(path);
  cached.pragma("journal_mode = WAL");
  cached.pragma("foreign_keys = ON");
  cachedPath = path;
  migrate(cached);
  return cached;
}

/**
 * Apply pending .sql migrations from db/migrations in filename order.
 * Migration bookkeeping lives in a `_migrations` table inside the database,
 * so setup from a clean database is a single idempotent call.
 */
export function migrate(db: Db = getDb()): string[] {
  db.exec(`CREATE TABLE IF NOT EXISTS _migrations (
    name TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );`);
  const appliedRows = db.prepare("SELECT name FROM _migrations").all() as {
    name: string;
  }[];
  const applied = new Set(appliedRows.map((r) => r.name));
  const files = readdirSync(getMigrationsDir())
    .filter((f) => f.endsWith(".sql"))
    .sort();
  const newlyApplied: string[] = [];
  const record = db.prepare("INSERT INTO _migrations (name, applied_at) VALUES (?, ?)");
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = readFileSync(join(getMigrationsDir(), file), "utf8");
    db.transaction(() => {
      db.exec(sql);
      record.run(file, new Date().toISOString());
    })();
    newlyApplied.push(file);
  }
  return newlyApplied;
}

/** Test hook: close the cached connection so the next getDb() reopens. */
export function closeDb(): void {
  if (cached) cached.close();
  cached = null;
  cachedPath = null;
}
