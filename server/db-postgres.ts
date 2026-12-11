import crypto from 'node:crypto';
import fs from 'node:fs';
import { Pool, type PoolClient, type PoolConfig } from 'pg';
import {
  BUSINESS_CATEGORIES,
  type BusinessCategory,
  type BusinessRecord,
  type DailyStatPoint,
} from '../shared/constants.ts';
import {
  createDefaultConnectLinks,
  parseStoredConnectLinks,
  type ConnectLinksConfig,
} from '../shared/connectLinks.ts';

export const REQUIRED_TABLES = ['admins', 'businesses', 'usage_stats', 'settings'] as const;

export interface AdminRow {
  id: string;
  email: string;
  password_hash: string;
  salt: string;
  role: string;
  created_at: string;
}

export class SlugConflictError extends Error {
  constructor(slug: string) {
    super(`A business with slug "${slug}" already exists.`);
    this.name = 'SlugConflictError';
  }
}

export interface RedactedBackupSnapshot {
  format: 'tapnexx-redacted-export-v1';
  backupScope: 'redacted-data-export';
  completeDisasterRecoveryBackup: false;
  notice: string;
  exportedAt: string;
  databaseEngine: 'postgresql' | 'sqlite';
  redactedFields: string[];
  counts: {
    admins: number;
    businesses: number;
    usage_stats: number;
    settings: number;
  };
  tables: {
    admins: Array<{
      id: string;
      email: string;
      role: string;
      created_at: string;
    }>;
    businesses: Array<{
      id: string;
      name: string;
      category: string;
      description: string;
      google_review_url: string;
      slug: string;
      custom_keywords: string[];
      disabled_keywords: string[];
      connect_links: ConnectLinksConfig;
      active: boolean;
      created_at: string;
      updated_at: string;
    }>;
    usage_stats: Array<{
      business_id: string;
      date: string;
      page_visits: number;
      generation_count: number;
    }>;
    settings: Array<{
      key: string;
      value: string;
      updated_at: string;
    }>;
  };
}

interface PgBusinessRow {
  id: string;
  name: string;
  category: string;
  description: string;
  google_review_url: string;
  profile_photo_url?: string;
  header_photo_url?: string;
  slug: string;
  custom_keywords: unknown;
  disabled_keywords: unknown;
  connect_links: unknown;
  active: boolean | number;
  created_at: string | Date;
  updated_at: string | Date;
  total_visits?: string | number;
  total_generations?: string | number;
}

interface PgAdminRow {
  id: string;
  email: string;
  password_hash: string;
  salt: string;
  role: string;
  created_at: string | Date;
}

interface PgErrorLike {
  code?: string;
  constraint?: string;
  message?: string;
}

const SAFE_SETTINGS_EXPORT_KEYS = new Set(['brandName', 'tagline', 'publicAppUrl']);
const DEFAULT_POOL_MAX = 5;
const MAX_POOL_MAX = 20;

let poolInstance: Pool | null = null;
let poolClosed = false;

export function isPostgresConfigured(): boolean {
  const raw = process.env.DATABASE_URL?.trim();
  return Boolean(raw && /^postgres(ql)?:\/\//i.test(raw));
}

function isLocalDatabaseHost(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase();
  return (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower.endsWith('.local')
  );
}

function loadOptionalCaCertificate(): string | undefined {
  const raw = process.env.DATABASE_SSL_CA?.trim();
  if (!raw) return undefined;
  if (raw.includes('BEGIN CERTIFICATE')) {
    return raw.replace(/\\n/g, '\n');
  }
  if (fs.existsSync(raw)) {
    return fs.readFileSync(raw, 'utf8');
  }
  throw new Error(
    'DATABASE_SSL_CA is set but is neither a PEM certificate nor an existing file path.'
  );
}

export function resolvePostgresPoolConfig(rawConnectionString?: string): PoolConfig {
  const connectionString = (rawConnectionString ?? process.env.DATABASE_URL ?? '').trim();
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL environment variable is not set. Configure your Supabase PostgreSQL connection string before connecting.'
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(connectionString);
  } catch {
    throw new Error('DATABASE_URL is not a valid PostgreSQL connection URL.');
  }

  if (parsedUrl.protocol !== 'postgres:' && parsedUrl.protocol !== 'postgresql:') {
    throw new Error('DATABASE_URL must use the postgres:// or postgresql:// scheme.');
  }

  const sslModeEnv = process.env.DATABASE_SSL?.trim().toLowerCase() ?? '';
  const caCert = loadOptionalCaCertificate();
  const isLocal = isLocalDatabaseHost(parsedUrl.hostname);

  let ssl: PoolConfig['ssl'];
  if (sslModeEnv === 'false' || sslModeEnv === '0' || sslModeEnv === 'disable') {
    ssl = false;
  } else if (caCert) {
    ssl = { rejectUnauthorized: true, ca: caCert };
  } else if (sslModeEnv === 'no-verify' || sslModeEnv === 'allow-self-signed') {
    ssl = { rejectUnauthorized: false };
  } else if (sslModeEnv === 'true' || sslModeEnv === '1' || sslModeEnv === 'strict' || sslModeEnv === 'verify-full') {
    ssl = { rejectUnauthorized: true };
  } else if (isLocal) {
    ssl = false;
  } else {
    // Remote hosts (including Supabase) require TLS by default with strict certificate verification.
    // If Supabase's root CA is not installed in the OS trust store, provide DATABASE_SSL_CA
    // (recommended) or explicitly opt into DATABASE_SSL=no-verify for Free-tier dev testing.
    ssl = { rejectUnauthorized: true };
  }

  // Remove sslmode query parameter when we explicitly pass `ssl` config so pg does not
  // silently override our explicit TLS configuration.
  if (parsedUrl.searchParams.has('sslmode')) {
    parsedUrl.searchParams.delete('sslmode');
  }

  const rawPoolMax = process.env.PGPOOL_MAX?.trim();
  const parsedPoolMax = rawPoolMax ? Number.parseInt(rawPoolMax, 10) : DEFAULT_POOL_MAX;
  const max =
    Number.isFinite(parsedPoolMax) && parsedPoolMax >= 1
      ? Math.min(MAX_POOL_MAX, parsedPoolMax)
      : DEFAULT_POOL_MAX;

  return {
    connectionString: parsedUrl.toString(),
    ssl,
    max,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
    allowExitOnIdle: false,
  };
}

export function getPostgresPool(): Pool {
  if (poolInstance && !poolClosed) {
    return poolInstance;
  }
  const config = resolvePostgresPoolConfig();
  const pool = new Pool(config);
  pool.on('error', (err) => {
    console.error(
      'Unexpected error on idle PostgreSQL pool client:',
      sanitizeDbErrorMessage(err)
    );
  });
  poolInstance = pool;
  poolClosed = false;
  return pool;
}

function sanitizeDbErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, 'postgresql://[REDACTED]');
}

function toIsoString(value: string | Date): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return String(value);
}

function parseJsonStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string');
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === 'string');
      }
    } catch {
      return [];
    }
  }
  return [];
}

function parseConnectLinksColumn(raw: unknown): ConnectLinksConfig {
  if (!raw) return createDefaultConnectLinks();
  if (typeof raw === 'object') {
    return parseStoredConnectLinks(raw);
  }
  if (typeof raw === 'string') {
    try {
      return parseStoredConnectLinks(JSON.parse(raw));
    } catch {
      return createDefaultConnectLinks();
    }
  }
  return createDefaultConnectLinks();
}

function mapAdminRow(row: PgAdminRow): AdminRow {
  return {
    id: row.id,
    email: row.email,
    password_hash: row.password_hash,
    salt: row.salt,
    role: row.role,
    created_at: toIsoString(row.created_at),
  };
}

function mapBusinessRow(row: PgBusinessRow): BusinessRecord {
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
    active: row.active === true || row.active === 1,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
    totalVisits: Number(row.total_visits ?? 0),
    totalGenerations: Number(row.total_generations ?? 0),
  };
}

function isSlugUniqueViolation(err: unknown): boolean {
  const pgErr = err as PgErrorLike | null;
  if (!pgErr || pgErr.code !== '23505') return false;
  const constraint = (pgErr.constraint || '').toLowerCase();
  const message = (pgErr.message || '').toLowerCase();
  return constraint.includes('slug') || message.includes('slug');
}

function todayUtcDate(): string {
  return new Date().toISOString().slice(0, 10);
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

function buildSlugPrefix(category: string, name: string): string {
  const base = (category !== 'Other' ? category : name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  return base || 'business';
}

async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPostgresPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Ignore rollback failure on broken connection
    }
    throw err;
  } finally {
    client.release();
  }
}

// =============================================================================
// ADMIN QUERIES
// =============================================================================

export async function getAdminCount(): Promise<number> {
  const { rows } = await getPostgresPool().query<{ count: string }>(
    'SELECT COUNT(*)::text AS count FROM public.admins'
  );
  return Number.parseInt(rows[0]?.count ?? '0', 10);
}

export async function getAdminByEmail(email: string): Promise<AdminRow | undefined> {
  const { rows } = await getPostgresPool().query<PgAdminRow>(
    'SELECT id, email, password_hash, salt, role, created_at FROM public.admins WHERE LOWER(email) = LOWER($1) LIMIT 1',
    [email.trim()]
  );
  return rows[0] ? mapAdminRow(rows[0]) : undefined;
}

export async function getFirstAdmin(): Promise<AdminRow | undefined> {
  const { rows } = await getPostgresPool().query<PgAdminRow>(
    'SELECT id, email, password_hash, salt, role, created_at FROM public.admins ORDER BY created_at ASC LIMIT 1'
  );
  return rows[0] ? mapAdminRow(rows[0]) : undefined;
}

export async function insertInitialAdmin(
  email: string,
  passwordHash: string,
  salt: string
): Promise<AdminRow | null> {
  return withTransaction(async (client) => {
    // Serialize concurrent first-admin claims atomically inside the transaction
    await client.query('LOCK TABLE public.admins IN EXCLUSIVE MODE');

    const countRes = await client.query<{ count: string }>(
      'SELECT COUNT(*)::text AS count FROM public.admins'
    );
    if (Number.parseInt(countRes.rows[0]?.count ?? '0', 10) > 0) {
      return null;
    }

    const id = `adm_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const now = new Date().toISOString();
    const normalizedEmail = email.trim().toLowerCase();

    const insertRes = await client.query<PgAdminRow>(
      `INSERT INTO public.admins (id, email, password_hash, salt, role, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, email, password_hash, salt, role, created_at`,
      [id, normalizedEmail, passwordHash, salt, 'super_admin', now]
    );

    return insertRes.rows[0] ? mapAdminRow(insertRes.rows[0]) : null;
  });
}

export async function updateAdminPassword(
  email: string,
  passwordHash: string,
  salt: string
): Promise<boolean> {
  const result = await getPostgresPool().query(
    'UPDATE public.admins SET password_hash = $1, salt = $2 WHERE LOWER(email) = LOWER($3)',
    [passwordHash, salt, email.trim()]
  );
  return (result.rowCount ?? 0) > 0;
}

// =============================================================================
// BUSINESS QUERIES
// =============================================================================

export async function findBusinessIdBySlug(slug: string): Promise<string | null> {
  const { rows } = await getPostgresPool().query<{ id: string }>(
    'SELECT id FROM public.businesses WHERE LOWER(slug) = LOWER($1) LIMIT 1',
    [slug.trim().toLowerCase()]
  );
  return rows[0]?.id ?? null;
}

async function generateUniqueSlug(category: string, name: string): Promise<string> {
  const prefix = buildSlugPrefix(category, name);
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const pool = getPostgresPool();

  for (let attempt = 0; attempt < 25; attempt++) {
    const bytes = crypto.randomBytes(4);
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
    const candidate = `${prefix}-${suffix}`;
    const existing = await pool.query(
      'SELECT 1 FROM public.businesses WHERE LOWER(slug) = LOWER($1) LIMIT 1',
      [candidate]
    );
    if (existing.rowCount === 0) {
      return candidate;
    }
  }

  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

export async function listBusinesses(filters?: {
  search?: string;
  category?: string;
  status?: 'all' | 'active' | 'inactive';
  limit?: number;
  includePhotos?: boolean;
}): Promise<BusinessRecord[]> {
  const clauses: string[] = [];
  const params: Array<string | number | boolean> = [];

  if (filters?.search && filters.search.trim()) {
    const term = `%${filters.search.trim().toLowerCase()}%`;
    params.push(term);
    const p = `$${params.length}`;
    clauses.push(
      `(LOWER(b.name) LIKE ${p} OR LOWER(b.slug) LIKE ${p} OR LOWER(b.description) LIKE ${p})`
    );
  }

  if (filters?.category && filters.category !== 'All') {
    params.push(filters.category);
    clauses.push(`b.category = $${params.length}`);
  }

  if (filters?.status === 'active') {
    clauses.push('b.active = TRUE');
  } else if (filters?.status === 'inactive') {
    clauses.push('b.active = FALSE');
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  let limitSql = '';
  if (typeof filters?.limit === 'number' && Number.isFinite(filters.limit) && filters.limit > 0) {
    params.push(Math.floor(filters.limit));
    limitSql = `LIMIT $${params.length}`;
  }

  const photoSelect =
    filters?.includePhotos === false
      ? `'' AS profile_photo_url,\n      '' AS header_photo_url,`
      : `b.profile_photo_url,\n      b.header_photo_url,`;

  const sql = `
    SELECT
      b.id,
      b.name,
      b.category,
      b.description,
      b.google_review_url,
      ${photoSelect}
      b.slug,
      b.custom_keywords,
      b.disabled_keywords,
      b.connect_links,
      b.active,
      b.created_at,
      b.updated_at,
      COALESCE(SUM(u.page_visits), 0) AS total_visits,
      COALESCE(SUM(u.generation_count), 0) AS total_generations
    FROM public.businesses b
    LEFT JOIN public.usage_stats u ON u.business_id = b.id
    ${whereSql}
    GROUP BY b.id
    ORDER BY b.updated_at DESC
    ${limitSql}
  `;

  const { rows } = await getPostgresPool().query<PgBusinessRow>(sql, params);
  return rows.map(mapBusinessRow);
}

export async function getBusinessById(id: string): Promise<BusinessRecord | null> {
  const { rows } = await getPostgresPool().query<PgBusinessRow>(
    `
    SELECT
      b.id,
      b.name,
      b.category,
      b.description,
      b.google_review_url,
      b.profile_photo_url,
      b.header_photo_url,
      b.slug,
      b.custom_keywords,
      b.disabled_keywords,
      b.connect_links,
      b.active,
      b.created_at,
      b.updated_at,
      COALESCE(SUM(u.page_visits), 0) AS total_visits,
      COALESCE(SUM(u.generation_count), 0) AS total_generations
    FROM public.businesses b
    LEFT JOIN public.usage_stats u ON u.business_id = b.id
    WHERE b.id = $1
    GROUP BY b.id
    `,
    [id]
  );

  return rows[0] ? mapBusinessRow(rows[0]) : null;
}

export async function getBusinessBySlug(slug: string): Promise<BusinessRecord | null> {
  const { rows } = await getPostgresPool().query<PgBusinessRow>(
    `
    SELECT
      b.id,
      b.name,
      b.category,
      b.description,
      b.google_review_url,
      b.profile_photo_url,
      b.header_photo_url,
      b.slug,
      b.custom_keywords,
      b.disabled_keywords,
      b.connect_links,
      b.active,
      b.created_at,
      b.updated_at,
      COALESCE(SUM(u.page_visits), 0) AS total_visits,
      COALESCE(SUM(u.generation_count), 0) AS total_generations
    FROM public.businesses b
    LEFT JOIN public.usage_stats u ON u.business_id = b.id
    WHERE LOWER(b.slug) = LOWER($1)
    GROUP BY b.id
    `,
    [slug.trim().toLowerCase()]
  );

  return rows[0] ? mapBusinessRow(rows[0]) : null;
}

export async function getPublicBusinessBySlug(slug: string): Promise<BusinessRecord | null> {
  const { rows } = await getPostgresPool().query<PgBusinessRow>(
    `
    SELECT
      id,
      name,
      category,
      description,
      google_review_url,
      profile_photo_url,
      header_photo_url,
      slug,
      custom_keywords,
      disabled_keywords,
      connect_links,
      active,
      created_at,
      updated_at
    FROM public.businesses
    WHERE LOWER(slug) = LOWER($1)
    LIMIT 1
    `,
    [slug.trim().toLowerCase()]
  );

  return rows[0] ? mapBusinessRow(rows[0]) : null;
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
  const id = `biz_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const explicitSlug = input.slug?.trim().toLowerCase();
  const slug = explicitSlug || (await generateUniqueSlug(input.category, input.name));
  const now = new Date().toISOString();
  const safeConnectLinks = input.connectLinks ?? createDefaultConnectLinks();

  if (explicitSlug && (await findBusinessIdBySlug(explicitSlug))) {
    throw new SlugConflictError(explicitSlug);
  }

  try {
    await getPostgresPool().query(
      `
      INSERT INTO public.businesses (
        id, name, category, description, google_review_url, profile_photo_url, header_photo_url, slug,
        custom_keywords, disabled_keywords, connect_links, active, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11::jsonb, $12, $13, $14)
      `,
      [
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
        Boolean(input.active),
        now,
        now,
      ]
    );
  } catch (err) {
    if (isSlugUniqueViolation(err)) {
      throw new SlugConflictError(slug);
    }
    throw err;
  }

  const created = await getBusinessById(id);
  if (!created) {
    throw new Error('Created business could not be reloaded.');
  }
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
  const existing = await getBusinessById(id);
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

  // Notice: id and slug are NEVER modified during ordinary updates so QR/NFC links stay permanent.
  await getPostgresPool().query(
    `
    UPDATE public.businesses
    SET name = $1,
        category = $2,
        description = $3,
        google_review_url = $4,
        profile_photo_url = $5,
        header_photo_url = $6,
        custom_keywords = $7::jsonb,
        disabled_keywords = $8::jsonb,
        connect_links = $9::jsonb,
        active = $10,
        updated_at = $11
    WHERE id = $12
    `,
    [
      nextName,
      nextCategory,
      nextDescription,
      nextUrl,
      nextProfilePhoto,
      nextHeaderPhoto,
      JSON.stringify(nextKeywords),
      JSON.stringify(nextDisabledKeywords),
      JSON.stringify(nextConnectLinks),
      Boolean(nextActive),
      now,
      id,
    ]
  );

  return getBusinessById(id);
}

export async function updateBusinessSlug(
  id: string,
  nextSlug: string
): Promise<BusinessRecord | null> {
  const normalized = nextSlug.trim().toLowerCase();

  const found = await withTransaction(async (client) => {
    const existingRes = await client.query<{ id: string; slug: string }>(
      'SELECT id, slug FROM public.businesses WHERE id = $1 FOR UPDATE',
      [id]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      return false;
    }

    if (existing.slug.toLowerCase() === normalized) {
      return true;
    }

    const collisionRes = await client.query<{ id: string }>(
      'SELECT id FROM public.businesses WHERE LOWER(slug) = LOWER($1) AND id <> $2 LIMIT 1',
      [normalized, id]
    );
    if (collisionRes.rowCount && collisionRes.rowCount > 0) {
      throw new SlugConflictError(normalized);
    }

    const now = new Date().toISOString();
    try {
      await client.query(
        'UPDATE public.businesses SET slug = $1, updated_at = $2 WHERE id = $3',
        [normalized, now, id]
      );
    } catch (err) {
      if (isSlugUniqueViolation(err)) {
        throw new SlugConflictError(normalized);
      }
      throw err;
    }

    return true;
  });

  if (!found) return null;
  return getBusinessById(id);
}

export async function deleteBusiness(id: string): Promise<boolean> {
  const result = await getPostgresPool().query('DELETE FROM public.businesses WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
}

export async function deleteBusinessWithSlugConfirmation(
  id: string,
  confirmSlug: string
): Promise<
  { ok: true; deletedSlug: string } | { ok: false; reason: 'not_found' | 'slug_mismatch' }
> {
  const normalizedConfirm = confirmSlug.trim().toLowerCase();

  return withTransaction(async (client) => {
    const existingRes = await client.query<{ id: string; slug: string }>(
      'SELECT id, slug FROM public.businesses WHERE id = $1 FOR UPDATE',
      [id]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      return { ok: false as const, reason: 'not_found' as const };
    }
    if (!normalizedConfirm || existing.slug.toLowerCase() !== normalizedConfirm) {
      return { ok: false as const, reason: 'slug_mismatch' as const };
    }
    await client.query('DELETE FROM public.businesses WHERE id = $1 AND slug = $2', [
      existing.id,
      existing.slug,
    ]);
    return { ok: true as const, deletedSlug: existing.slug };
  });
}

// =============================================================================
// ANALYTICS / USAGE STATS QUERIES
// =============================================================================

export async function incrementBusinessVisit(businessId: string): Promise<void> {
  const date = todayUtcDate();
  await getPostgresPool().query(
    `
    INSERT INTO public.usage_stats (business_id, date, page_visits, generation_count)
    VALUES ($1, $2, 1, 0)
    ON CONFLICT (business_id, date)
    DO UPDATE SET page_visits = public.usage_stats.page_visits + 1
    `,
    [businessId, date]
  );
}

export async function incrementBusinessGeneration(businessId: string): Promise<void> {
  const date = todayUtcDate();
  await getPostgresPool().query(
    `
    INSERT INTO public.usage_stats (business_id, date, page_visits, generation_count)
    VALUES ($1, $2, 0, 1)
    ON CONFLICT (business_id, date)
    DO UPDATE SET generation_count = public.usage_stats.generation_count + 1
    `,
    [businessId, date]
  );
}

export async function getDailyStats(days = 14, businessId?: string): Promise<DailyStatPoint[]> {
  const dates = getLastNDates(days);
  const startDate = dates[0];

  const { rows } = businessId
    ? await getPostgresPool().query<{ date: string; visits: string; generations: string }>(
        `
        SELECT date, SUM(page_visits)::text AS visits, SUM(generation_count)::text AS generations
        FROM public.usage_stats
        WHERE business_id = $1 AND date >= $2
        GROUP BY date
        `,
        [businessId, startDate]
      )
    : await getPostgresPool().query<{ date: string; visits: string; generations: string }>(
        `
        SELECT date, SUM(page_visits)::text AS visits, SUM(generation_count)::text AS generations
        FROM public.usage_stats
        WHERE date >= $1
        GROUP BY date
        `,
        [startDate]
      );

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

export async function getOverviewMetrics() {
  const pool = getPostgresPool();
  const [bizRes, usageRes, dailyStats, recentActivity] = await Promise.all([
    pool.query<{ total: string; active_count: string; inactive_count: string }>(
      `
      SELECT
        COUNT(*)::text AS total,
        COALESCE(SUM(CASE WHEN active THEN 1 ELSE 0 END), 0)::text AS active_count,
        COALESCE(SUM(CASE WHEN NOT active THEN 1 ELSE 0 END), 0)::text AS inactive_count
      FROM public.businesses
      `
    ),
    pool.query<{ total_visits: string; total_generations: string }>(
      `
      SELECT
        COALESCE(SUM(page_visits), 0)::text AS total_visits,
        COALESCE(SUM(generation_count), 0)::text AS total_generations
      FROM public.usage_stats
      `
    ),
    getDailyStats(14),
    listBusinesses({ limit: 6, includePhotos: false }),
  ]);

  const bizCounts = bizRes.rows[0];
  const usageCounts = usageRes.rows[0];

  return {
    totals: {
      totalBusinesses: Number(bizCounts?.total ?? 0),
      activeBusinesses: Number(bizCounts?.active_count ?? 0),
      inactiveBusinesses: Number(bizCounts?.inactive_count ?? 0),
      totalPageVisits: Number(usageCounts?.total_visits ?? 0),
      totalGenerations: Number(usageCounts?.total_generations ?? 0),
    },
    dailyStats,
    recentActivity,
  };
}

// =============================================================================
// SETTINGS QUERIES
// =============================================================================

export async function getAllSettings(): Promise<Record<string, string>> {
  const { rows } = await getPostgresPool().query<{ key: string; value: string }>(
    'SELECT key, value FROM public.settings'
  );
  const out: Record<string, string> = {};
  for (const row of rows) {
    out[row.key] = row.value;
  }
  return out;
}

export async function saveSettings(updates: Record<string, string>): Promise<void> {
  const entries = Object.entries(updates);
  if (entries.length === 0) return;

  const now = new Date().toISOString();
  await withTransaction(async (client) => {
    for (const [key, value] of entries) {
      await client.query(
        `
        INSERT INTO public.settings (key, value, updated_at)
        VALUES ($1, $2, $3)
        ON CONFLICT (key)
        DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
        `,
        [key, value, now]
      );
    }
  });
}

// =============================================================================
// REDACTED VERIFIED JSON BACKUP EXPORT (Admin-Only, Never Exposes Hashes/Secrets)
// =============================================================================

export async function exportRedactedDatabaseSnapshot(): Promise<RedactedBackupSnapshot> {
  const client = await getPostgresPool().connect();
  try {
    // Use a read-only REPEATABLE READ transaction for a consistent point-in-time snapshot across all 4 tables
    await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');

    // Explicitly omit password_hash and salt so credentials are never exported.
    // Execute sequentially on the single transaction client for Supabase PgBouncer compatibility.
    const adminsRes = await client.query<{
      id: string;
      email: string;
      role: string;
      created_at: string | Date;
    }>('SELECT id, email, role, created_at FROM public.admins ORDER BY created_at ASC');

    const businessesRes = await client.query<PgBusinessRow>(
      `SELECT id, name, category, description, google_review_url, slug,
              custom_keywords, disabled_keywords, connect_links, active, created_at, updated_at
       FROM public.businesses
       ORDER BY created_at ASC`
    );

    const usageRes = await client.query<{
      business_id: string;
      date: string;
      page_visits: number;
      generation_count: number;
    }>(
      `SELECT business_id, date, page_visits, generation_count
       FROM public.usage_stats
       ORDER BY date ASC, business_id ASC`
    );

    const settingsRes = await client.query<{
      key: string;
      value: string;
      updated_at: string | Date;
    }>('SELECT key, value, updated_at FROM public.settings ORDER BY key ASC');

    await client.query('COMMIT');

    const admins = adminsRes.rows.map((row) => ({
      id: row.id,
      email: row.email,
      role: row.role,
      created_at: toIsoString(row.created_at),
    }));

    const businesses = businessesRes.rows.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      description: row.description || '',
      google_review_url: row.google_review_url,
      slug: row.slug,
      custom_keywords: parseJsonStringArray(row.custom_keywords),
      disabled_keywords: parseJsonStringArray(row.disabled_keywords),
      connect_links: parseConnectLinksColumn(row.connect_links),
      active: row.active === true || row.active === 1,
      created_at: toIsoString(row.created_at),
      updated_at: toIsoString(row.updated_at),
    }));

    const usage_stats = usageRes.rows.map((row) => ({
      business_id: row.business_id,
      date: row.date,
      page_visits: Number(row.page_visits ?? 0),
      generation_count: Number(row.generation_count ?? 0),
    }));

    // Export only safe platform settings keys; omit any unexpected secret-like key defensively
    const settings = settingsRes.rows
      .filter((row) => SAFE_SETTINGS_EXPORT_KEYS.has(row.key))
      .map((row) => ({
        key: row.key,
        value: row.value,
        updated_at: toIsoString(row.updated_at),
      }));

    return {
      format: 'tapnexx-redacted-export-v1',
      backupScope: 'redacted-data-export',
      completeDisasterRecoveryBackup: false,
      notice:
        'Redacted application data export only. Admin password hashes, salts, API keys, and server secrets are intentionally excluded. This file is NOT a complete disaster-recovery backup; use Supabase automated backups or pg_dump for full database recovery.',
      exportedAt: new Date().toISOString(),
      databaseEngine: 'postgresql',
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
      await client.query('ROLLBACK');
    } catch {
      // Ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
}

// =============================================================================
// READINESS, HEALTH & GRACEFUL SHUTDOWN
// =============================================================================

export async function checkDatabaseReadiness(): Promise<{ ok: boolean; tablesReady: boolean }> {
  try {
    if (poolClosed || !isPostgresConfigured()) {
      return { ok: false, tablesReady: false };
    }
    const pool = getPostgresPool();
    await pool.query('SELECT 1');
    const { rows } = await pool.query<{ table_name: string }>(
      `
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name = ANY($1::text[])
      `,
      [[...REQUIRED_TABLES]]
    );
    const tablesReady = rows.length === REQUIRED_TABLES.length;
    return { ok: tablesReady, tablesReady };
  } catch {
    return { ok: false, tablesReady: false };
  }
}

export async function isDatabaseHealthy(): Promise<boolean> {
  const status = await checkDatabaseReadiness();
  return status.ok;
}

export async function closeDatabase(): Promise<void> {
  if (poolClosed) return;
  poolClosed = true;
  if (!poolInstance) return;

  const active = poolInstance;
  poolInstance = null;
  try {
    await active.end();
  } catch (err) {
    console.error('PostgreSQL pool close warning during shutdown:', sanitizeDbErrorMessage(err));
  }
}
