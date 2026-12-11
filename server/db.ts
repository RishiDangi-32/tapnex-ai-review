import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  BUSINESS_CATEGORIES,
  normalizePublicAppUrl,
  type BusinessCategory,
  type BusinessRecord,
  type DailyStatPoint,
} from '../shared/constants.ts';
import {
  createDefaultConnectLinks,
  parseStoredConnectLinks,
  type ConnectLinksConfig,
} from '../shared/connectLinks.ts';

const configuredDataDir = process.env.DATA_DIR?.trim();
export const DATA_DIR = configuredDataDir
  ? path.resolve(configuredDataDir)
  : path.resolve(process.cwd(), 'data');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const DB_PATH = path.join(DATA_DIR, 'tapnex.db');

function openDatabaseInstance(): Database.Database {
  const instance = new Database(DB_PATH);
  instance.pragma('journal_mode = WAL');
  instance.pragma('foreign_keys = ON');
  return instance;
}

let db: Database.Database = openDatabaseInstance();

db.exec(`
  CREATE TABLE IF NOT EXISTS admins (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'super_admin',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS businesses (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    google_review_url TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    custom_keywords TEXT NOT NULL DEFAULT '[]',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS usage_stats (
    business_id TEXT NOT NULL,
    date TEXT NOT NULL,
    page_visits INTEGER NOT NULL DEFAULT 0,
    generation_count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (business_id, date),
    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_businesses_slug ON businesses(slug);
  CREATE INDEX IF NOT EXISTS idx_businesses_category ON businesses(category);
  CREATE INDEX IF NOT EXISTS idx_usage_stats_date ON usage_stats(date);
`);

// Safe additive migrations: preserve all existing records, IDs, slugs, and settings
const businessColumns = db.prepare('PRAGMA table_info(businesses)').all() as Array<{
  name: string;
}>;
if (!businessColumns.some((col) => col.name === 'disabled_keywords')) {
  db.exec("ALTER TABLE businesses ADD COLUMN disabled_keywords TEXT NOT NULL DEFAULT '[]'");
}
if (!businessColumns.some((col) => col.name === 'connect_links')) {
  db.exec("ALTER TABLE businesses ADD COLUMN connect_links TEXT NOT NULL DEFAULT '{}'");
}
if (!businessColumns.some((col) => col.name === 'profile_photo_url')) {
  db.exec("ALTER TABLE businesses ADD COLUMN profile_photo_url TEXT NOT NULL DEFAULT ''");
}
if (!businessColumns.some((col) => col.name === 'header_photo_url')) {
  db.exec("ALTER TABLE businesses ADD COLUMN header_photo_url TEXT NOT NULL DEFAULT ''");
}

function todayUtcDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultSettingsSeed(): void {
  const now = new Date().toISOString();
  const defaults: Array<[string, string]> = [
    ['brandName', 'TAPNEXX'],
    ['tagline', 'One Tap. Endless Possibilities.'],
    ['publicAppUrl', normalizePublicAppUrl(process.env.APP_URL)],
  ];
  const insertStmt = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)'
  );
  for (const [key, value] of defaults) {
    insertStmt.run(key, value, now);
  }
  // Upgrade legacy default global brand setting from TAPNEX to TAPNEXX without affecting custom overrides or business records
  db.prepare(
    "UPDATE settings SET value = 'TAPNEXX', updated_at = ? WHERE key = 'brandName' AND value = 'TAPNEX'"
  ).run(now);
}

defaultSettingsSeed();

interface BusinessRow {
  id: string;
  name: string;
  category: string;
  description: string;
  google_review_url: string;
  profile_photo_url?: string;
  header_photo_url?: string;
  slug: string;
  custom_keywords: string;
  disabled_keywords?: string;
  connect_links?: string;
  active: number;
  created_at: string;
  updated_at: string;
  total_visits?: number;
  total_generations?: number;
}

function parseJsonStringArray(raw?: string): string[] {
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

function parseConnectLinksColumn(raw?: string): ConnectLinksConfig {
  if (!raw) return createDefaultConnectLinks();
  try {
    return parseStoredConnectLinks(JSON.parse(raw));
  } catch {
    return createDefaultConnectLinks();
  }
}

function mapBusinessRow(row: BusinessRow): BusinessRecord {
  const keywords = parseJsonStringArray(row.custom_keywords);
  const disabledKeywords = parseJsonStringArray(row.disabled_keywords);
  const connectLinks = parseConnectLinksColumn(row.connect_links);

  const category = (BUSINESS_CATEGORIES as readonly string[]).includes(row.category)
    ? (row.category as BusinessCategory)
    : 'Other';

  return {
    id: row.id,
    name: row.name,
    category,
    description: row.description || '',
    googleReviewUrl: row.google_review_url,
    profilePhotoUrl: row.profile_photo_url || '',
    headerPhotoUrl: row.header_photo_url || '',
    slug: row.slug,
    customKeywords: keywords,
    disabledKeywords,
    connectLinks,
    active: row.active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    totalVisits: Number(row.total_visits ?? 0),
    totalGenerations: Number(row.total_generations ?? 0),
  };
}

function buildSlugPrefix(category: string, name: string): string {
  const base = (category !== 'Other' ? category : name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  return base || 'business';
}

export class SlugConflictError extends Error {
  constructor(slug: string) {
    super(`A business with slug "${slug}" already exists.`);
    this.name = 'SlugConflictError';
  }
}

export function findBusinessIdBySlug(slug: string): string | null {
  const row = db
    .prepare('SELECT id FROM businesses WHERE LOWER(slug) = LOWER(?) LIMIT 1')
    .get(slug.trim().toLowerCase()) as { id: string } | undefined;
  return row ? row.id : null;
}

function generateUniqueSlug(category: string, name: string): string {
  const prefix = buildSlugPrefix(category, name);
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const checkStmt = db.prepare('SELECT 1 FROM businesses WHERE LOWER(slug) = LOWER(?)');

  for (let attempt = 0; attempt < 25; attempt++) {
    const bytes = crypto.randomBytes(4);
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
    const candidate = `${prefix}-${suffix}`;
    if (!checkStmt.get(candidate)) {
      return candidate;
    }
  }

  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

export interface AdminRow {
  id: string;
  email: string;
  password_hash: string;
  salt: string;
  role: string;
  created_at: string;
}

export function getAdminCount(): number {
  const row = db.prepare('SELECT COUNT(*) as count FROM admins').get() as { count: number };
  return row.count;
}

export function getAdminByEmail(email: string): AdminRow | undefined {
  return db
    .prepare('SELECT * FROM admins WHERE LOWER(email) = LOWER(?) LIMIT 1')
    .get(email.trim()) as AdminRow | undefined;
}

export function getFirstAdmin(): AdminRow | undefined {
  return db.prepare('SELECT * FROM admins ORDER BY created_at ASC LIMIT 1').get() as
    | AdminRow
    | undefined;
}

export function insertInitialAdmin(
  email: string,
  passwordHash: string,
  salt: string
): AdminRow | null {
  const createTx = db.transaction(() => {
    const existingCount = getAdminCount();
    if (existingCount > 0) {
      return null;
    }
    const id = `adm_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const now = new Date().toISOString();
    const normalizedEmail = email.trim().toLowerCase();
    db.prepare(
      'INSERT INTO admins (id, email, password_hash, salt, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, normalizedEmail, passwordHash, salt, 'super_admin', now);
    return {
      id,
      email: normalizedEmail,
      password_hash: passwordHash,
      salt,
      role: 'super_admin',
      created_at: now,
    };
  });

  return createTx();
}

export function updateAdminPassword(email: string, passwordHash: string, salt: string): boolean {
  const result = db
    .prepare('UPDATE admins SET password_hash = ?, salt = ? WHERE LOWER(email) = LOWER(?)')
    .run(passwordHash, salt, email.trim());
  return result.changes > 0;
}

export function listBusinesses(filters?: {
  search?: string;
  category?: string;
  status?: 'all' | 'active' | 'inactive';
  limit?: number;
  includePhotos?: boolean;
}): BusinessRecord[] {
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (filters?.search && filters.search.trim()) {
    const term = `%${filters.search.trim().toLowerCase()}%`;
    clauses.push('(LOWER(b.name) LIKE ? OR LOWER(b.slug) LIKE ? OR LOWER(b.description) LIKE ?)');
    params.push(term, term, term);
  }

  if (filters?.category && filters.category !== 'All') {
    clauses.push('b.category = ?');
    params.push(filters.category);
  }

  if (filters?.status === 'active') {
    clauses.push('b.active = 1');
  } else if (filters?.status === 'inactive') {
    clauses.push('b.active = 0');
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  let limitSql = '';
  if (typeof filters?.limit === 'number' && Number.isFinite(filters.limit) && filters.limit > 0) {
    limitSql = 'LIMIT ?';
    params.push(Math.floor(filters.limit));
  }

  const selectCols =
    filters?.includePhotos === false
      ? `b.id, b.name, b.category, b.description, b.google_review_url,
      '' AS profile_photo_url, '' AS header_photo_url,
      b.slug, b.custom_keywords, b.disabled_keywords, b.connect_links,
      b.active, b.created_at, b.updated_at`
      : 'b.*';

  const sql = `
    SELECT
      ${selectCols},
      COALESCE(SUM(u.page_visits), 0) AS total_visits,
      COALESCE(SUM(u.generation_count), 0) AS total_generations
    FROM businesses b
    LEFT JOIN usage_stats u ON u.business_id = b.id
    ${whereSql}
    GROUP BY b.id
    ORDER BY b.updated_at DESC
    ${limitSql}
  `;

  const rows = db.prepare(sql).all(...params) as BusinessRow[];
  return rows.map(mapBusinessRow);
}

export function getBusinessById(id: string): BusinessRecord | null {
  const row = db
    .prepare(
      `
      SELECT
        b.*,
        COALESCE(SUM(u.page_visits), 0) AS total_visits,
        COALESCE(SUM(u.generation_count), 0) AS total_generations
      FROM businesses b
      LEFT JOIN usage_stats u ON u.business_id = b.id
      WHERE b.id = ?
      GROUP BY b.id
    `
    )
    .get(id) as BusinessRow | undefined;

  return row ? mapBusinessRow(row) : null;
}

export function getBusinessBySlug(slug: string): BusinessRecord | null {
  const row = db
    .prepare(
      `
      SELECT
        b.*,
        COALESCE(SUM(u.page_visits), 0) AS total_visits,
        COALESCE(SUM(u.generation_count), 0) AS total_generations
      FROM businesses b
      LEFT JOIN usage_stats u ON u.business_id = b.id
      WHERE b.slug = ?
      GROUP BY b.id
    `
    )
    .get(slug.trim().toLowerCase()) as BusinessRow | undefined;

  return row ? mapBusinessRow(row) : null;
}

export function getPublicBusinessBySlug(slug: string): BusinessRecord | null {
  const row = db
    .prepare(
      `
      SELECT
        id, name, category, description, google_review_url,
        profile_photo_url, header_photo_url, slug,
        custom_keywords, disabled_keywords, connect_links,
        active, created_at, updated_at
      FROM businesses
      WHERE slug = ?
      LIMIT 1
    `
    )
    .get(slug.trim().toLowerCase()) as BusinessRow | undefined;

  return row ? mapBusinessRow(row) : null;
}

export function createBusiness(input: {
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
}): BusinessRecord {
  const id = `biz_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const explicitSlug = input.slug?.trim().toLowerCase();
  const slug = explicitSlug || generateUniqueSlug(input.category, input.name);
  const now = new Date().toISOString();
  const safeConnectLinks = input.connectLinks ?? createDefaultConnectLinks();

  if (explicitSlug && findBusinessIdBySlug(explicitSlug)) {
    throw new SlugConflictError(explicitSlug);
  }

  try {
    db.prepare(
      `
      INSERT INTO businesses (
        id, name, category, description, google_review_url, profile_photo_url, header_photo_url,
        slug, custom_keywords, disabled_keywords, connect_links, active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      id,
      input.name.trim(),
      input.category,
      input.description.trim(),
      input.googleReviewUrl.trim(),
      (input.profilePhotoUrl ?? '').trim(),
      (input.headerPhotoUrl ?? '').trim(),
      slug,
      JSON.stringify(input.customKeywords),
      JSON.stringify(input.disabledKeywords ?? []),
      JSON.stringify(safeConnectLinks),
      input.active ? 1 : 0,
      now,
      now
    );
  } catch (err) {
    if (err instanceof Error && err.message.includes('UNIQUE constraint failed: businesses.slug')) {
      throw new SlugConflictError(slug);
    }
    throw err;
  }

  return getBusinessById(id)!;
}

export function updateBusiness(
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
): BusinessRecord | null {
  const existing = getBusinessById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextName = input.name !== undefined ? input.name.trim() : existing.name;
  const nextCategory = input.category !== undefined ? input.category : existing.category;
  const nextDescription =
    input.description !== undefined ? input.description.trim() : existing.description;
  const nextUrl =
    input.googleReviewUrl !== undefined ? input.googleReviewUrl.trim() : existing.googleReviewUrl;
  const nextProfilePhoto =
    input.profilePhotoUrl !== undefined
      ? input.profilePhotoUrl.trim()
      : existing.profilePhotoUrl;
  const nextHeaderPhoto =
    input.headerPhotoUrl !== undefined ? input.headerPhotoUrl.trim() : existing.headerPhotoUrl;
  const nextKeywords =
    input.customKeywords !== undefined ? input.customKeywords : existing.customKeywords;
  const nextDisabledKeywords =
    input.disabledKeywords !== undefined ? input.disabledKeywords : existing.disabledKeywords;
  const nextConnectLinks =
    input.connectLinks !== undefined ? input.connectLinks : existing.connectLinks;
  const nextActive = input.active !== undefined ? input.active : existing.active;

  // Notice: slug is NEVER modified so existing QR codes & NFC cards keep working permanently.
  db.prepare(
    `
    UPDATE businesses
    SET name = ?, category = ?, description = ?, google_review_url = ?, profile_photo_url = ?, header_photo_url = ?, custom_keywords = ?, disabled_keywords = ?, connect_links = ?, active = ?, updated_at = ?
    WHERE id = ?
  `
  ).run(
    nextName,
    nextCategory,
    nextDescription,
    nextUrl,
    nextProfilePhoto,
    nextHeaderPhoto,
    JSON.stringify(nextKeywords),
    JSON.stringify(nextDisabledKeywords),
    JSON.stringify(nextConnectLinks),
    nextActive ? 1 : 0,
    now,
    id
  );

  return getBusinessById(id);
}

export function updateBusinessSlug(id: string, nextSlug: string): BusinessRecord | null {
  const normalized = nextSlug.trim().toLowerCase();
  const updateTx = db.transaction(() => {
    const existing = db
      .prepare('SELECT id, slug FROM businesses WHERE id = ?')
      .get(id) as { id: string; slug: string } | undefined;
    if (!existing) {
      return null;
    }

    if (existing.slug.toLowerCase() === normalized) {
      return getBusinessById(id);
    }

    const collision = db
      .prepare('SELECT id FROM businesses WHERE LOWER(slug) = LOWER(?) AND id != ? LIMIT 1')
      .get(normalized, id) as { id: string } | undefined;
    if (collision) {
      throw new SlugConflictError(normalized);
    }

    const now = new Date().toISOString();
    try {
      db.prepare('UPDATE businesses SET slug = ?, updated_at = ? WHERE id = ?').run(
        normalized,
        now,
        id
      );
    } catch (err) {
      if (
        err instanceof Error &&
        err.message.includes('UNIQUE constraint failed: businesses.slug')
      ) {
        throw new SlugConflictError(normalized);
      }
      throw err;
    }

    return getBusinessById(id);
  });

  return updateTx();
}

export function deleteBusiness(id: string): boolean {
  const result = db.prepare('DELETE FROM businesses WHERE id = ?').run(id);
  return result.changes > 0;
}

export function deleteBusinessWithSlugConfirmation(
  id: string,
  confirmSlug: string
): { ok: true; deletedSlug: string } | { ok: false; reason: 'not_found' | 'slug_mismatch' } {
  const normalizedConfirm = confirmSlug.trim().toLowerCase();
  const deleteTx = db.transaction(() => {
    const existing = db
      .prepare('SELECT id, slug FROM businesses WHERE id = ?')
      .get(id) as { id: string; slug: string } | undefined;
    if (!existing) {
      return { ok: false as const, reason: 'not_found' as const };
    }
    if (!normalizedConfirm || existing.slug.toLowerCase() !== normalizedConfirm) {
      return { ok: false as const, reason: 'slug_mismatch' as const };
    }
    db.prepare('DELETE FROM businesses WHERE id = ? AND slug = ?').run(existing.id, existing.slug);
    return { ok: true as const, deletedSlug: existing.slug };
  });

  return deleteTx();
}

export function incrementBusinessVisit(businessId: string): void {
  const date = todayUtcDate();
  db.prepare(
    `
    INSERT INTO usage_stats (business_id, date, page_visits, generation_count)
    VALUES (?, ?, 1, 0)
    ON CONFLICT(business_id, date) DO UPDATE SET page_visits = page_visits + 1
  `
  ).run(businessId, date);
}

export function incrementBusinessGeneration(businessId: string): void {
  const date = todayUtcDate();
  db.prepare(
    `
    INSERT INTO usage_stats (business_id, date, page_visits, generation_count)
    VALUES (?, ?, 0, 1)
    ON CONFLICT(business_id, date) DO UPDATE SET generation_count = generation_count + 1
  `
  ).run(businessId, date);
}

function getLastNDates(days: number): string[] {
  const dates: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

export function getDailyStats(days = 14, businessId?: string): DailyStatPoint[] {
  const dates = getLastNDates(days);
  const startDate = dates[0];

  const rows = businessId
    ? (db
        .prepare(
          `
        SELECT date, SUM(page_visits) AS visits, SUM(generation_count) AS generations
        FROM usage_stats
        WHERE business_id = ? AND date >= ?
        GROUP BY date
      `
        )
        .all(businessId, startDate) as Array<{
        date: string;
        visits: number;
        generations: number;
      }>)
    : (db
        .prepare(
          `
        SELECT date, SUM(page_visits) AS visits, SUM(generation_count) AS generations
        FROM usage_stats
        WHERE date >= ?
        GROUP BY date
      `
        )
        .all(startDate) as Array<{
        date: string;
        visits: number;
        generations: number;
      }>);

  const byDate = new Map(rows.map((r) => [r.date, r]));
  return dates.map((date) => {
    const hit = byDate.get(date);
    return {
      date,
      pageVisits: Number(hit?.visits ?? 0),
      generationCount: Number(hit?.generations ?? 0),
    };
  });
}

export function getOverviewMetrics() {
  const bizCounts = db
    .prepare(
      `
      SELECT
        COUNT(*) AS total,
        COALESCE(SUM(CASE WHEN active = 1 THEN 1 ELSE 0 END), 0) AS active_count,
        COALESCE(SUM(CASE WHEN active = 0 THEN 1 ELSE 0 END), 0) AS inactive_count
      FROM businesses
    `
    )
    .get() as { total: number; active_count: number; inactive_count: number };

  const usageCounts = db
    .prepare(
      `
      SELECT
        COALESCE(SUM(page_visits), 0) AS total_visits,
        COALESCE(SUM(generation_count), 0) AS total_generations
      FROM usage_stats
    `
    )
    .get() as { total_visits: number; total_generations: number };

  const recentActivity = listBusinesses({ limit: 6, includePhotos: false });

  return {
    totals: {
      totalBusinesses: Number(bizCounts.total ?? 0),
      activeBusinesses: Number(bizCounts.active_count ?? 0),
      inactiveBusinesses: Number(bizCounts.inactive_count ?? 0),
      totalPageVisits: Number(usageCounts.total_visits ?? 0),
      totalGenerations: Number(usageCounts.total_generations ?? 0),
    },
    dailyStats: getDailyStats(14),
    recentActivity,
  };
}

export function getAllSettings(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const out: Record<string, string> = {};
  for (const row of rows) {
    out[row.key] = row.value;
  }
  return out;
}

export function saveSettings(updates: Record<string, string>): void {
  const now = new Date().toISOString();
  const stmt = db.prepare(
    `
    INSERT INTO settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `
  );
  const tx = db.transaction(() => {
    for (const [key, value] of Object.entries(updates)) {
      stmt.run(key, value, now);
    }
  });
  tx();
}

export const REQUIRED_TABLES = ['admins', 'businesses', 'usage_stats', 'settings'] as const;

let databaseClosed = false;
let restoreInProgress = false;
let activeDatabaseOperations = 0;

export async function backupLiveDatabaseTo(destinationPath: string): Promise<void> {
  if (!db || !db.open) {
    throw new Error('Database connection is not open for backup.');
  }
  await db.backup(destinationPath);
}

export function isDatabaseRestoreInProgress(): boolean {
  return restoreInProgress;
}

export function setDatabaseRestoreInProgress(active: boolean): void {
  restoreInProgress = active;
}

export function beginDatabaseOperation(): void {
  activeDatabaseOperations += 1;
}

export function endDatabaseOperation(): void {
  activeDatabaseOperations = Math.max(0, activeDatabaseOperations - 1);
}

export function getActiveDatabaseOperationCount(): number {
  return activeDatabaseOperations;
}

export function checkDatabaseReadiness(): { ok: boolean; tablesReady: boolean } {
  try {
    if (restoreInProgress || !db || !db.open) {
      return { ok: false, tablesReady: false };
    }
    db.prepare('SELECT 1').get();
    const rows = db
      .prepare(
        `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('admins', 'businesses', 'usage_stats', 'settings')`
      )
      .all() as Array<{ name: string }>;
    const tablesReady = rows.length === REQUIRED_TABLES.length;
    return { ok: tablesReady, tablesReady };
  } catch {
    return { ok: false, tablesReady: false };
  }
}

export function runDatabaseIntegrityCheck(): boolean {
  try {
    if (!db || !db.open) return false;
    const rows = db.pragma('integrity_check') as Array<{ integrity_check?: string }>;
    return rows.length === 1 && rows[0]?.integrity_check === 'ok';
  } catch {
    return false;
  }
}

export function isDatabaseHealthy(): boolean {
  return checkDatabaseReadiness().ok;
}

export function closeDatabaseForMaintenance(): void {
  if (!db || !db.open) return;

  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
  } catch (err) {
    console.error(
      'SQLite WAL checkpoint warning during maintenance close:',
      err instanceof Error ? err.message : String(err)
    );
  }

  db.close();
}

export function reopenDatabase(): void {
  if (db && db.open) {
    return;
  }
  db = openDatabaseInstance();
  databaseClosed = false;
}

export function closeDatabase(): void {
  if (databaseClosed) return;
  databaseClosed = true;

  if (!db || !db.open) return;

  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
  } catch (err) {
    console.error(
      'SQLite WAL checkpoint warning during shutdown:',
      err instanceof Error ? err.message : String(err)
    );
  }

  try {
    db.close();
  } catch (err) {
    console.error(
      'SQLite close error during shutdown:',
      err instanceof Error ? err.message : String(err)
    );
  }
}
