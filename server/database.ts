import type { BusinessCategory, BusinessRecord, DailyStatPoint } from '../shared/constants.ts';
import {
  createDefaultConnectLinks,
  parseStoredConnectLinks,
  type ConnectLinksConfig,
} from '../shared/connectLinks.ts';
import * as pgDb from './db-postgres.ts';
import type { AdminRow, RedactedBackupSnapshot } from './db-postgres.ts';
import { ensurePostgresSchemaOnStartup } from './migrate-postgres.ts';

export type { AdminRow, RedactedBackupSnapshot };
export type DatabaseEngine = 'postgresql' | 'sqlite';

const SAFE_SETTINGS_EXPORT_KEYS = new Set(['brandName', 'tagline', 'publicAppUrl']);
const FORBIDDEN_EXPORT_KEYS = new Set([
  'password_hash',
  'passwordHash',
  'salt',
  'secret',
  'apiKey',
  'api_key',
  'GEMINI_API_KEY',
  'SESSION_SECRET',
  'DATABASE_URL',
  'ADMIN_SETUP_TOKEN',
  'ADMIN_PASSWORD',
]);

type SqliteDbModule = typeof import('./db.ts');
type SqliteBackupModule = typeof import('./backup.ts');

let sqliteDbModule: SqliteDbModule | null = null;
let sqliteBackupModule: SqliteBackupModule | null = null;

const PUBLIC_BUSINESS_CACHE_TTL_MS = 15_000;
const PUBLIC_BUSINESS_CACHE_MAX_SIZE = 500;
const SETTINGS_CACHE_TTL_MS = 60_000;

const publicBusinessCache = new Map<
  string,
  { value: BusinessRecord | null; expiresAt: number }
>();
let settingsCache: { value: Record<string, string>; expiresAt: number } | null = null;

export function invalidatePublicBusinessCache(slug?: string): void {
  if (slug) {
    publicBusinessCache.delete(slug.trim().toLowerCase());
    return;
  }
  publicBusinessCache.clear();
}

export function invalidateSettingsCache(): void {
  settingsCache = null;
}

export function hasDatabaseUrlEnv(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

export function getActiveDatabaseEngine(): DatabaseEngine {
  return hasDatabaseUrlEnv() ? 'postgresql' : 'sqlite';
}

export function isPostgresActive(): boolean {
  return getActiveDatabaseEngine() === 'postgresql';
}

export function getActiveDatabaseEngineLabel(): string {
  return isPostgresActive()
    ? 'PostgreSQL (Supabase / Persistent Server Database)'
    : 'SQLite (Local Persistent Server Database)';
}

async function loadSqliteDb(): Promise<SqliteDbModule> {
  if (!sqliteDbModule) {
    sqliteDbModule = await import('./db.ts');
  }
  return sqliteDbModule;
}

async function loadSqliteBackup(): Promise<SqliteBackupModule> {
  if (!sqliteBackupModule) {
    sqliteBackupModule = await import('./backup.ts');
  }
  return sqliteBackupModule;
}

/**
 * Validates active database startup configuration without mutating any live database.
 * - PostgreSQL mode: validates DATABASE_URL, SSL settings, and PGPOOL_MAX strictly (never silently falls back to SQLite).
 * - SQLite mode: preloads the local SQLite database and backup modules.
 */
export async function initDatabaseEngine(): Promise<DatabaseEngine> {
  const engine = getActiveDatabaseEngine();
  if (engine === 'postgresql') {
    pgDb.resolvePostgresPoolConfig();
    if (process.env.SKIP_AUTO_SCHEMA_MIGRATION !== 'true') {
      try {
        const result = await ensurePostgresSchemaOnStartup();
        if (result.schemaApplied) {
          console.log(
            `TAPNEXX PostgreSQL schema applied and verified (${result.tablesVerified.join(', ')})`
          );
        } else {
          console.log(
            `TAPNEXX PostgreSQL connection verified (${result.tablesVerified.join(', ')})`
          );
        }
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err);
        const safe = raw.replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, 'postgresql://[REDACTED]');
        console.error('TAPNEXX PostgreSQL startup connection/schema warning:', safe);
      }
    }
    return 'postgresql';
  }
  await loadSqliteDb();
  await loadSqliteBackup();
  return 'sqlite';
}

export function isSlugConflictError(err: unknown): boolean {
  if (err instanceof pgDb.SlugConflictError) {
    return true;
  }
  if (sqliteDbModule && err instanceof sqliteDbModule.SlugConflictError) {
    return true;
  }
  return err instanceof Error && err.name === 'SlugConflictError';
}

// =============================================================================
// MAINTENANCE / OPERATION TRACKING (SQLite restore lock; no-op in PostgreSQL)
// =============================================================================

export function isDatabaseRestoreInProgress(): boolean {
  if (isPostgresActive()) return false;
  return sqliteDbModule ? sqliteDbModule.isDatabaseRestoreInProgress() : false;
}

export function beginDatabaseOperation(): void {
  if (isPostgresActive()) return;
  sqliteDbModule?.beginDatabaseOperation();
}

export function endDatabaseOperation(): void {
  if (isPostgresActive()) return;
  sqliteDbModule?.endDatabaseOperation();
}

// =============================================================================
// ADMIN QUERIES
// =============================================================================

export async function getAdminCount(): Promise<number> {
  if (isPostgresActive()) {
    return pgDb.getAdminCount();
  }
  const sqlite = await loadSqliteDb();
  return sqlite.getAdminCount();
}

export async function getAdminByEmail(email: string): Promise<AdminRow | undefined> {
  if (isPostgresActive()) {
    return pgDb.getAdminByEmail(email);
  }
  const sqlite = await loadSqliteDb();
  return sqlite.getAdminByEmail(email);
}

export async function getFirstAdmin(): Promise<AdminRow | undefined> {
  if (isPostgresActive()) {
    return pgDb.getFirstAdmin();
  }
  const sqlite = await loadSqliteDb();
  return sqlite.getFirstAdmin();
}

export async function insertInitialAdmin(
  email: string,
  passwordHash: string,
  salt: string
): Promise<AdminRow | null> {
  if (isPostgresActive()) {
    return pgDb.insertInitialAdmin(email, passwordHash, salt);
  }
  const sqlite = await loadSqliteDb();
  return sqlite.insertInitialAdmin(email, passwordHash, salt);
}

export async function updateAdminPassword(
  email: string,
  passwordHash: string,
  salt: string
): Promise<boolean> {
  if (isPostgresActive()) {
    return pgDb.updateAdminPassword(email, passwordHash, salt);
  }
  const sqlite = await loadSqliteDb();
  return sqlite.updateAdminPassword(email, passwordHash, salt);
}

// =============================================================================
// BUSINESS QUERIES
// =============================================================================

export async function findBusinessIdBySlug(slug: string): Promise<string | null> {
  if (isPostgresActive()) {
    return pgDb.findBusinessIdBySlug(slug);
  }
  const sqlite = await loadSqliteDb();
  return sqlite.findBusinessIdBySlug(slug);
}

export async function listBusinesses(filters?: {
  search?: string;
  category?: string;
  status?: 'all' | 'active' | 'inactive';
  limit?: number;
  includePhotos?: boolean;
}): Promise<BusinessRecord[]> {
  if (isPostgresActive()) {
    return pgDb.listBusinesses(filters);
  }
  const sqlite = await loadSqliteDb();
  return sqlite.listBusinesses(filters);
}

export async function getBusinessById(id: string): Promise<BusinessRecord | null> {
  if (isPostgresActive()) {
    return pgDb.getBusinessById(id);
  }
  const sqlite = await loadSqliteDb();
  return sqlite.getBusinessById(id);
}

export async function getBusinessBySlug(slug: string): Promise<BusinessRecord | null> {
  if (isPostgresActive()) {
    return pgDb.getBusinessBySlug(slug);
  }
  const sqlite = await loadSqliteDb();
  return sqlite.getBusinessBySlug(slug);
}

export async function getPublicBusinessBySlug(slug: string): Promise<BusinessRecord | null> {
  const normalized = slug.trim().toLowerCase();
  const now = Date.now();
  const cached = publicBusinessCache.get(normalized);
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  const record = isPostgresActive()
    ? await pgDb.getPublicBusinessBySlug(normalized)
    : (await loadSqliteDb()).getPublicBusinessBySlug(normalized);

  if (publicBusinessCache.size >= PUBLIC_BUSINESS_CACHE_MAX_SIZE) {
    publicBusinessCache.clear();
  }
  publicBusinessCache.set(normalized, {
    value: record,
    expiresAt: now + PUBLIC_BUSINESS_CACHE_TTL_MS,
  });
  return record;
}

export async function createBusiness(input: {
  name: string;
  category: BusinessCategory;
  description: string;
  googleReviewUrl: string;
  profilePhotoUrl?: string;
  headerPhotoUrl?: string;
  slug?: string;
  customKeywords: string[];
  disabledKeywords?: string[];
  connectLinks?: ConnectLinksConfig;
  active: boolean;
}): Promise<BusinessRecord> {
  const created = isPostgresActive()
    ? await pgDb.createBusiness(input)
    : (await loadSqliteDb()).createBusiness(input);
  invalidatePublicBusinessCache(created.slug);
  return created;
}

export async function updateBusiness(
  id: string,
  input: {
    name?: string;
    category?: BusinessCategory;
    description?: string;
    googleReviewUrl?: string;
    profilePhotoUrl?: string;
    headerPhotoUrl?: string;
    customKeywords?: string[];
    disabledKeywords?: string[];
    connectLinks?: ConnectLinksConfig;
    active?: boolean;
  }
): Promise<BusinessRecord | null> {
  const updated = isPostgresActive()
    ? await pgDb.updateBusiness(id, input)
    : (await loadSqliteDb()).updateBusiness(id, input);
  if (updated) {
    invalidatePublicBusinessCache(updated.slug);
  } else {
    invalidatePublicBusinessCache();
  }
  return updated;
}

export async function updateBusinessSlug(
  id: string,
  nextSlug: string
): Promise<BusinessRecord | null> {
  const updated = isPostgresActive()
    ? await pgDb.updateBusinessSlug(id, nextSlug)
    : (await loadSqliteDb()).updateBusinessSlug(id, nextSlug);
  invalidatePublicBusinessCache();
  return updated;
}

export async function deleteBusiness(id: string): Promise<boolean> {
  const deleted = isPostgresActive()
    ? await pgDb.deleteBusiness(id)
    : (await loadSqliteDb()).deleteBusiness(id);
  if (deleted) {
    invalidatePublicBusinessCache();
  }
  return deleted;
}

export async function deleteBusinessWithSlugConfirmation(
  id: string,
  confirmSlug: string
): Promise<
  { ok: true; deletedSlug: string } | { ok: false; reason: 'not_found' | 'slug_mismatch' }
> {
  const res = isPostgresActive()
    ? await pgDb.deleteBusinessWithSlugConfirmation(id, confirmSlug)
    : (await loadSqliteDb()).deleteBusinessWithSlugConfirmation(id, confirmSlug);
  if (res.ok) {
    invalidatePublicBusinessCache(res.deletedSlug);
  }
  return res;
}

// =============================================================================
// ANALYTICS / USAGE STATS QUERIES
// =============================================================================

export async function incrementBusinessVisit(businessId: string): Promise<void> {
  if (isPostgresActive()) {
    await pgDb.incrementBusinessVisit(businessId);
    return;
  }
  const sqlite = await loadSqliteDb();
  sqlite.incrementBusinessVisit(businessId);
}

export async function incrementBusinessGeneration(businessId: string): Promise<void> {
  if (isPostgresActive()) {
    await pgDb.incrementBusinessGeneration(businessId);
    return;
  }
  const sqlite = await loadSqliteDb();
  sqlite.incrementBusinessGeneration(businessId);
}

export async function getDailyStats(days = 14, businessId?: string): Promise<DailyStatPoint[]> {
  if (isPostgresActive()) {
    return pgDb.getDailyStats(days, businessId);
  }
  const sqlite = await loadSqliteDb();
  return sqlite.getDailyStats(days, businessId);
}

export async function getOverviewMetrics() {
  if (isPostgresActive()) {
    return pgDb.getOverviewMetrics();
  }
  const sqlite = await loadSqliteDb();
  return sqlite.getOverviewMetrics();
}

// =============================================================================
// SETTINGS QUERIES
// =============================================================================

export async function getAllSettings(): Promise<Record<string, string>> {
  const now = Date.now();
  if (settingsCache && settingsCache.expiresAt > now) {
    return settingsCache.value;
  }

  const value = isPostgresActive()
    ? await pgDb.getAllSettings()
    : (await loadSqliteDb()).getAllSettings();

  settingsCache = {
    value,
    expiresAt: now + SETTINGS_CACHE_TTL_MS,
  };
  return value;
}

export async function saveSettings(updates: Record<string, string>): Promise<void> {
  if (isPostgresActive()) {
    await pgDb.saveSettings(updates);
  } else {
    const sqlite = await loadSqliteDb();
    sqlite.saveSettings(updates);
  }
  invalidateSettingsCache();
}

// =============================================================================
// VERIFIED REDACTED JSON EXPORT (BOTH POSTGRESQL AND SQLITE FALLBACK)
// =============================================================================

function parseJsonStringArraySafe(raw?: string): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === 'string');
    }
  } catch {
    return [];
  }
  return [];
}

function parseConnectLinksSafe(raw?: string): ConnectLinksConfig {
  if (!raw) return createDefaultConnectLinks();
  try {
    return parseStoredConnectLinks(JSON.parse(raw));
  } catch {
    return createDefaultConnectLinks();
  }
}

async function exportRedactedSqliteSnapshot(): Promise<RedactedBackupSnapshot> {
  const sqlite = await loadSqliteDb();
  const { default: Database } = await import('better-sqlite3');
  const readonlyDb = new Database(sqlite.DB_PATH, { readonly: true });

  try {
    readonlyDb.exec('BEGIN DEFERRED');
    const adminsRows = readonlyDb
      .prepare('SELECT id, email, role, created_at FROM admins ORDER BY created_at ASC')
      .all() as Array<{ id: string; email: string; role: string; created_at: string }>;

    const businessRows = readonlyDb
      .prepare(
        `SELECT id, name, category, description, google_review_url, slug,
                custom_keywords, disabled_keywords, connect_links, active, created_at, updated_at
         FROM businesses
         ORDER BY created_at ASC`
      )
      .all() as Array<{
      id: string;
      name: string;
      category: string;
      description: string;
      google_review_url: string;
      slug: string;
      custom_keywords: string;
      disabled_keywords?: string;
      connect_links?: string;
      active: number;
      created_at: string;
      updated_at: string;
    }>;

    const usageRows = readonlyDb
      .prepare(
        `SELECT business_id, date, page_visits, generation_count
         FROM usage_stats
         ORDER BY date ASC, business_id ASC`
      )
      .all() as Array<{
      business_id: string;
      date: string;
      page_visits: number;
      generation_count: number;
    }>;

    const settingsRows = readonlyDb
      .prepare('SELECT key, value, updated_at FROM settings ORDER BY key ASC')
      .all() as Array<{ key: string; value: string; updated_at: string }>;

    readonlyDb.exec('COMMIT');

    const admins = adminsRows.map((row) => ({
      id: row.id,
      email: row.email,
      role: row.role,
      created_at: row.created_at,
    }));

    const businesses = businessRows.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      description: row.description || '',
      google_review_url: row.google_review_url,
      slug: row.slug,
      custom_keywords: parseJsonStringArraySafe(row.custom_keywords),
      disabled_keywords: parseJsonStringArraySafe(row.disabled_keywords),
      connect_links: parseConnectLinksSafe(row.connect_links),
      active: row.active === 1,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }));

    const usage_stats = usageRows.map((row) => ({
      business_id: row.business_id,
      date: row.date,
      page_visits: Number(row.page_visits ?? 0),
      generation_count: Number(row.generation_count ?? 0),
    }));

    const settings = settingsRows
      .filter((row) => SAFE_SETTINGS_EXPORT_KEYS.has(row.key))
      .map((row) => ({
        key: row.key,
        value: row.value,
        updated_at: row.updated_at,
      }));

    return {
      format: 'tapnexx-redacted-export-v1',
      backupScope: 'redacted-data-export',
      completeDisasterRecoveryBackup: false,
      notice:
        'Redacted application data export only. Admin password hashes, salts, API keys, and server secrets are intentionally excluded. This file is NOT a complete disaster-recovery backup; use Supabase automated backups, pg_dump, or local SQLite .db archives for full disaster recovery.',
      exportedAt: new Date().toISOString(),
      databaseEngine: 'sqlite',
      redactedFields: ['admins.password_hash', 'admins.salt', 'server_secrets_and_api_keys'],
      counts: {
        admins: admins.length,
        businesses: businesses.length,
        usage_stats: usage_stats.length,
        settings: settings.length,
      },
      tables: {
        admins,
        businesses,
        usage_stats,
        settings,
      },
    };
  } catch (err) {
    try {
      readonlyDb.exec('ROLLBACK');
    } catch {
      // Ignore rollback failure on read-only handle
    }
    throw err;
  } finally {
    readonlyDb.close();
  }
}

export function verifyRedactedSnapshot(snapshot: RedactedBackupSnapshot): void {
  if (
    snapshot.format !== 'tapnexx-redacted-export-v1' ||
    snapshot.backupScope !== 'redacted-data-export' ||
    snapshot.completeDisasterRecoveryBackup !== false
  ) {
    throw new Error('Export verification failed: invalid export header metadata.');
  }

  const { tables, counts } = snapshot;
  if (
    !Array.isArray(tables.admins) ||
    !Array.isArray(tables.businesses) ||
    !Array.isArray(tables.usage_stats) ||
    !Array.isArray(tables.settings)
  ) {
    throw new Error('Export verification failed: missing table collections.');
  }

  if (
    counts.admins !== tables.admins.length ||
    counts.businesses !== tables.businesses.length ||
    counts.usage_stats !== tables.usage_stats.length ||
    counts.settings !== tables.settings.length
  ) {
    throw new Error('Export verification failed: row counts do not match exported tables.');
  }

  for (const admin of tables.admins) {
    for (const key of Object.keys(admin as Record<string, unknown>)) {
      if (FORBIDDEN_EXPORT_KEYS.has(key)) {
        throw new Error(`Export verification failed: sensitive field "${key}" detected in admins.`);
      }
    }
  }

  for (const setting of tables.settings) {
    if (!SAFE_SETTINGS_EXPORT_KEYS.has(setting.key)) {
      throw new Error(
        `Export verification failed: non-allowlisted setting key "${setting.key}" detected.`
      );
    }
  }
}

export async function exportVerifiedRedactedJsonBackup(): Promise<{
  jsonText: string;
  downloadFilename: string;
  sizeBytes: number;
  snapshot: RedactedBackupSnapshot;
}> {
  const snapshot = isPostgresActive()
    ? await pgDb.exportRedactedDatabaseSnapshot()
    : await exportRedactedSqliteSnapshot();

  verifyRedactedSnapshot(snapshot);

  const jsonText = JSON.stringify(snapshot, null, 2) + '\n';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const downloadFilename = `tapnexx-redacted-export-${stamp}.json`;

  return {
    jsonText,
    downloadFilename,
    sizeBytes: Buffer.byteLength(jsonText, 'utf8'),
    snapshot,
  };
}

// =============================================================================
// SQLITE LOCAL ARCHIVE BACKUP & RESTORE DISPATCHERS
// =============================================================================

export async function startLocalSqliteBackupsIfApplicable(): Promise<void> {
  if (isPostgresActive()) return;
  const backup = await loadSqliteBackup();
  backup.startAutomaticBackups();
}

export function stopLocalSqliteBackupsIfApplicable(): void {
  if (isPostgresActive()) return;
  sqliteBackupModule?.stopAutomaticBackups();
}

export async function listLocalBackups() {
  if (isPostgresActive()) {
    return {
      backups: [] as Array<{
        filename: string;
        sizeBytes: number;
        createdAt: string;
        kind: string;
      }>,
      engine: 'postgresql' as const,
      note: 'Local SQLite .db backup archives apply to SQLite fallback mode only. For PostgreSQL, use the verified redacted JSON export for data portability and Supabase automated backups or pg_dump for complete disaster recovery.',
    };
  }
  const backup = await loadSqliteBackup();
  return {
    backups: backup.listAvailableBackups(),
    engine: 'sqlite' as const,
  };
}

export async function restoreLocalSqliteBackup(backupFilename: string) {
  if (isPostgresActive()) {
    return {
      ok: false as const,
      status: 400,
      error:
        'In-app .db file restore is only available in local SQLite fallback mode. For PostgreSQL disaster recovery, restore through Supabase backups or pg_dump / pg_restore.',
    };
  }
  const backup = await loadSqliteBackup();
  const result = await backup.restoreDatabaseFromBackup(backupFilename);
  if (result.ok) {
    invalidatePublicBusinessCache();
    invalidateSettingsCache();
  }
  return result;
}

// =============================================================================
// READINESS, HEALTH & GRACEFUL SHUTDOWN
// =============================================================================

export async function checkDatabaseReadiness(): Promise<{ ok: boolean; tablesReady: boolean }> {
  if (isPostgresActive()) {
    return pgDb.checkDatabaseReadiness();
  }
  const sqlite = await loadSqliteDb();
  return sqlite.checkDatabaseReadiness();
}

export async function isDatabaseHealthy(): Promise<boolean> {
  const status = await checkDatabaseReadiness();
  return status.ok;
}

export async function closeDatabase(): Promise<void> {
  if (isPostgresActive()) {
    await pgDb.closeDatabase();
    return;
  }
  sqliteDbModule?.closeDatabase();
}
