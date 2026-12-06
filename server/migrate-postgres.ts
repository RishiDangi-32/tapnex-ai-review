import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizePublicAppUrl } from '../shared/constants.ts';
import {
  closeDatabase,
  getPostgresPool,
  REQUIRED_TABLES,
} from './db-postgres.ts';

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const CANDIDATE_SQL_PATHS = [
  path.resolve(CURRENT_DIR, 'sql', '001_init.sql'),
  path.resolve(process.cwd(), 'server', 'sql', '001_init.sql'),
];
export const INIT_SCHEMA_SQL_PATH =
  CANDIDATE_SQL_PATHS.find((p) => fs.existsSync(p)) ?? CANDIDATE_SQL_PATHS[1];

export interface SchemaMigrationResult {
  sqlFile: string;
  tablesVerified: string[];
  settingsSeeded: string[];
}

async function ensureBusinessesPhotoColumns(client: {
  query: (text: string) => Promise<unknown>;
}): Promise<void> {
  await client.query(`
    ALTER TABLE public.businesses
      ADD COLUMN IF NOT EXISTS profile_photo_url TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS header_photo_url TEXT NOT NULL DEFAULT '';
  `);
}

export async function applyPostgresSchema(): Promise<SchemaMigrationResult> {
  if (!fs.existsSync(INIT_SCHEMA_SQL_PATH)) {
    throw new Error(`Schema migration file not found at ${INIT_SCHEMA_SQL_PATH}`);
  }

  const sql = fs.readFileSync(INIT_SCHEMA_SQL_PATH, 'utf8');
  const pool = getPostgresPool();
  const client = await pool.connect();

  try {
    await client.query(sql);
    await ensureBusinessesPhotoColumns(client);

    // Seed publicAppUrl from APP_URL only if valid and currently empty (never overwrites an existing custom URL)
    const envAppUrl = normalizePublicAppUrl(process.env.APP_URL);
    if (envAppUrl) {
      await client.query(
        `UPDATE public.settings
         SET value = $1, updated_at = NOW()
         WHERE key = 'publicAppUrl' AND value = ''`,
        [envAppUrl]
      );
    }

    const tablesRes = await client.query<{ table_name: string }>(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_name = ANY($1::text[])
       ORDER BY table_name ASC`,
      [[...REQUIRED_TABLES]]
    );

    const tablesVerified = tablesRes.rows.map((r) => r.table_name);
    if (tablesVerified.length !== REQUIRED_TABLES.length) {
      const missing = REQUIRED_TABLES.filter((t) => !tablesVerified.includes(t));
      throw new Error(`Schema verification failed. Missing tables: ${missing.join(', ')}`);
    }

    const settingsRes = await client.query<{ key: string }>(
      'SELECT key FROM public.settings ORDER BY key ASC'
    );

    return {
      sqlFile: 'server/sql/001_init.sql',
      tablesVerified,
      settingsSeeded: settingsRes.rows.map((r) => r.key),
    };
  } finally {
    client.release();
  }
}

export async function ensurePostgresSchemaOnStartup(): Promise<{
  connected: boolean;
  schemaApplied: boolean;
  tablesVerified: string[];
}> {
  const pool = getPostgresPool();
  const client = await pool.connect();
  let existingTables: string[] = [];

  try {
    await client.query('SELECT 1');
    const tablesRes = await client.query<{ table_name: string }>(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_name = ANY($1::text[])
       ORDER BY table_name ASC`,
      [[...REQUIRED_TABLES]]
    );
    existingTables = tablesRes.rows.map((r) => r.table_name);
  } finally {
    client.release();
  }

  if (existingTables.length === REQUIRED_TABLES.length) {
    const colClient = await pool.connect();
    try {
      await ensureBusinessesPhotoColumns(colClient);
    } finally {
      colClient.release();
    }
    return {
      connected: true,
      schemaApplied: false,
      tablesVerified: existingTables,
    };
  }

  const applied = await applyPostgresSchema();
  return {
    connected: true,
    schemaApplied: true,
    tablesVerified: applied.tablesVerified,
  };
}

function isDirectCliExecution(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  const currentFile = fileURLToPath(import.meta.url);
  return (
    path.resolve(entry) === currentFile &&
    path.basename(currentFile).startsWith('migrate-postgres')
  );
}

if (isDirectCliExecution()) {
  applyPostgresSchema()
    .then(async (result) => {
      console.log('TAPNEXX PostgreSQL schema applied and verified:', {
        sqlFile: result.sqlFile,
        tablesVerified: result.tablesVerified,
        settingsSeeded: result.settingsSeeded,
      });
      await closeDatabase();
      process.exit(0);
    })
    .catch(async (err) => {
      const raw = err instanceof Error ? err.message : String(err);
      const safeMessage = raw.replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, 'postgresql://[REDACTED]');
      console.error('TAPNEXX PostgreSQL schema migration failed:', safeMessage);
      await closeDatabase();
      process.exit(1);
    });
}
