import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  BUSINESS_CATEGORIES,
  isReservedSlug,
  isValidLanguage,
  isValidReviewStyle,
  isValidSlug,
  MAX_CUSTOM_KEYWORDS,
  MAX_KEYWORD_LENGTH,
  normalizeKeywordText,
  normalizePublicAppUrl,
  validateBusinessImageUrl,
  validateGoogleReviewUrl,
  type BusinessCategory,
  type PlatformSettings,
  type ReviewWritingStyle,
  type SupportedLanguage,
} from './shared/constants.ts';
import {
  buildPublicConnectLinks,
  createDefaultConnectLinks,
  validateConnectLinksPayload,
} from './shared/connectLinks.ts';
import {
  assertAuthStartupConfig,
  authenticateAdmin,
  changeAdminPassword,
  claimFirstAdmin,
  createSessionToken,
  extractBearerToken,
  getSetupAuthPolicy,
  isAdminInitialized,
  isEnvManagedAdmin,
  requireAdmin,
  verifySessionToken,
} from './server/auth.ts';
import {
  beginDatabaseOperation,
  checkDatabaseReadiness,
  closeDatabase,
  createBusiness,
  deleteBusinessWithSlugConfirmation,
  endDatabaseOperation,
  exportVerifiedRedactedJsonBackup,
  getActiveDatabaseEngine,
  getActiveDatabaseEngineLabel,
  getAllSettings,
  getBusinessById,
  getDailyStats,
  getOverviewMetrics,
  getPublicBusinessBySlug,
  incrementBusinessGeneration,
  incrementBusinessVisit,
  initDatabaseEngine,
  isDatabaseHealthy,
  isDatabaseRestoreInProgress,
  isSlugConflictError,
  listBusinesses,
  listLocalBackups,
  restoreLocalSqliteBackup,
  saveSettings,
  startLocalSqliteBackupsIfApplicable,
  stopLocalSqliteBackupsIfApplicable,
  updateBusiness,
  updateBusinessSlug,
} from './server/database.ts';
import {
  checkRateLimit,
  GEMINI_REVIEW_MODEL,
  generateHonestReview,
  isGeminiConfigured,
  RATE_LIMIT_MAX_REQUESTS,
  RATE_LIMIT_WINDOW_MS,
} from './server/gemini.ts';

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const DIST_INDEX = path.join(DIST_DIR, 'index.html');
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (process.env.DEV_SERVER !== 'true' && fs.existsSync(DIST_INDEX));

function sanitizeKeywords(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = normalizeKeywordText(item).slice(0, MAX_KEYWORD_LENGTH);
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    cleaned.push(trimmed);
    if (cleaned.length >= MAX_CUSTOM_KEYWORDS) break;
  }
  return cleaned;
}

const TRUST_PROXY_NAMED_VALUES = new Set(['loopback', 'linklocal', 'uniquelocal']);
const SAFE_IP_OR_CIDR_PATTERN = /^[0-9a-fA-F:.]+(\/\d{1,3})?$/;

export function resolveTrustProxyConfig(
  rawValue: string | undefined
): boolean | number | string {
  const trimmed = rawValue?.trim() ?? '';
  if (!trimmed) {
    // Default to 1 reverse proxy hop (standard for Cloud Run, Render, Railway, Fly.io, single Nginx).
    // Set TRUST_PROXY=false (or 0) if the Node server is directly exposed without a reverse proxy.
    return 1;
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'false' || lower === '0' || lower === 'off' || lower === 'none') {
    return false;
  }

  // Never allow blind trust of all proxies, which permits arbitrary X-Forwarded-For spoofing.
  if (lower === 'true' || lower === '*') {
    console.warn(
      'Security warning: TRUST_PROXY="true" is disallowed because it trusts arbitrary proxy headers. Falling back to TRUST_PROXY=false. Configure an exact hop count (e.g. "1") or trusted proxy CIDR/keyword.'
    );
    return false;
  }

  if (/^[1-5]$/.test(trimmed)) {
    return Number(trimmed);
  }

  const entries = trimmed
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (
    entries.length > 0 &&
    entries.every(
      (entry) =>
        TRUST_PROXY_NAMED_VALUES.has(entry.toLowerCase()) ||
        SAFE_IP_OR_CIDR_PATTERN.test(entry)
    )
  ) {
    return entries.join(', ');
  }

  console.warn(
    'Security warning: Invalid TRUST_PROXY value ignored. Falling back to TRUST_PROXY=false.'
  );
  return false;
}

function getClientIp(req: express.Request): string {
  // Always rely on Express's trust-proxy-validated req.ip rather than reading raw X-Forwarded-For.
  const rawIp = (req.ip || req.socket.remoteAddress || 'unknown').trim();
  return rawIp.startsWith('::ffff:') ? rawIp.slice(7) : rawIp;
}

function detectRequestOrigin(req: express.Request, trustProxyEnabled: boolean): string {
  const proto = req.protocol || 'https';
  let host = req.headers.host || `localhost:${PORT}`;
  if (trustProxyEnabled) {
    const forwardedHost = req.headers['x-forwarded-host'];
    if (typeof forwardedHost === 'string' && forwardedHost.trim()) {
      const candidate = forwardedHost.split(',')[0].trim();
      if (/^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(candidate)) {
        host = candidate;
      }
    }
  }
  return `${proto}://${host}`;
}

function asyncHandler(
  fn: (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => Promise<void> | void
): express.RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function sanitizeErrorForLogs(err: unknown): string {
  const raw = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  // Redact any bearer tokens, PostgreSQL URLs, or key-like strings defensively before logging
  return raw
    .replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, 'postgresql://[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/(AIza[0-9A-Za-z_-]{10,}|sk-[0-9A-Za-z_-]{10,})/g, '[REDACTED]');
}

function isBlockedPublicPath(decodedPath: string, isProd: boolean): boolean {
  const normalizedPath =
    path.posix.normalize(decodedPath).toLowerCase().replace(/\/+$/, '') || '/';
  const segments = normalizedPath.split('/').filter(Boolean);

  // Never expose server source, database files, backups, dotfiles (.env, .git), or root configs
  if (
    normalizedPath === '/data' ||
    normalizedPath.startsWith('/data/') ||
    normalizedPath === '/server' ||
    normalizedPath.startsWith('/server/') ||
    normalizedPath === '/server.ts' ||
    normalizedPath === '/server.js' ||
    normalizedPath === '/server.mjs' ||
    normalizedPath === '/server.cjs' ||
    normalizedPath === '/package.json' ||
    normalizedPath === '/package-lock.json' ||
    normalizedPath === '/bun.lock' ||
    normalizedPath === '/bun.lockb' ||
    normalizedPath === '/tsconfig.json' ||
    normalizedPath === '/metadata.json' ||
    /^\/vite\.config\.(ts|js|mjs|cjs)$/.test(normalizedPath) ||
    segments.some((segment) => segment.startsWith('.env') || segment === '.git') ||
    /\.(db|db-wal|db-shm|sqlite|sqlite3|sql|bak)$/.test(normalizedPath)
  ) {
    return true;
  }

  // Block Vite dev raw filesystem escape routes targeting project source, configs, or files outside node_modules
  if (normalizedPath === '/@fs' || normalizedPath.startsWith('/@fs/')) {
    const insideNodeModules = normalizedPath.includes('/node_modules/');
    if (!insideNodeModules) {
      return true;
    }
  }

  // In production, never serve source maps or raw TypeScript/source directories (preserve /src/assets/ images)
  if (isProd) {
    if (
      /\.map$/.test(normalizedPath) ||
      /\.(ts|tsx)$/.test(normalizedPath) ||
      normalizedPath === '/shared' ||
      normalizedPath.startsWith('/shared/') ||
      normalizedPath === '/scripts' ||
      normalizedPath.startsWith('/scripts/') ||
      ((normalizedPath === '/src' || normalizedPath.startsWith('/src/')) &&
        !normalizedPath.startsWith('/src/assets/'))
    ) {
      return true;
    }
  }

  return false;
}

const COMPRESSIBLE_TYPE_RE =
  /^(?:text\/|application\/(?:json|javascript|ecmascript|xml|wasm)|image\/svg\+xml)/i;

function gzipCompressionMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const acceptEncoding = String(req.headers['accept-encoding'] || '').toLowerCase();
  if (
    req.method === 'HEAD' ||
    req.method === 'OPTIONS' ||
    Boolean(req.headers.range) ||
    req.path === '/api/admin/database/backup/download' ||
    !acceptEncoding.includes('gzip')
  ) {
    next();
    return;
  }

  const origWriteHead = res.writeHead.bind(res);
  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);

  let decided = false;
  let gzipStream: zlib.Gzip | null = null;
  let endCallbacks: Array<() => void> = [];
  let downstreamBackpressure = false;
  let gzipBackpressure = false;

  const decideAndStart = (statusCode: number) => {
    if (decided) return;
    decided = true;

    const contentEncoding = res.getHeader('Content-Encoding');
    const contentType = String(res.getHeader('Content-Type') || '');
    const lowerType = contentType.toLowerCase();
    const rawLength = res.getHeader('Content-Length');
    const numericLength =
      typeof rawLength === 'number'
        ? rawLength
        : typeof rawLength === 'string'
          ? Number.parseInt(rawLength, 10)
          : Number.NaN;

    const shouldCompress =
      statusCode >= 200 &&
      statusCode < 300 &&
      statusCode !== 204 &&
      !contentEncoding &&
      !lowerType.startsWith('text/event-stream') &&
      COMPRESSIBLE_TYPE_RE.test(contentType) &&
      (!Number.isFinite(numericLength) || numericLength >= 512);

    if (!shouldCompress) return;

    res.removeHeader('Content-Length');
    res.setHeader('Content-Encoding', 'gzip');
    res.vary('Accept-Encoding');

    gzipStream = zlib.createGzip({ level: 5 });
    gzipStream.on('data', (chunk: Buffer) => {
      if (!origWrite(chunk) && gzipStream) {
        downstreamBackpressure = true;
        gzipStream.pause();
      }
    });
    res.on('drain', () => {
      if (downstreamBackpressure && gzipStream) {
        downstreamBackpressure = false;
        gzipStream.resume();
      }
    });
    gzipStream.on('drain', () => {
      if (gzipBackpressure) {
        gzipBackpressure = false;
        res.emit('drain');
      }
    });
    gzipStream.on('end', () => {
      origEnd(() => {
        for (const cb of endCallbacks) cb();
        endCallbacks = [];
      });
    });
    gzipStream.on('error', () => {
      gzipStream = null;
      if (!res.writableEnded) {
        origEnd();
      }
    });
    res.on('close', () => {
      if (gzipStream && !gzipStream.destroyed) {
        gzipStream.destroy();
      }
    });
  };

  res.writeHead = function (
    statusCode: number,
    reasonOrHeaders?: string | NodeJS.Dict<number | string | readonly string[]>,
    maybeHeaders?: NodeJS.Dict<number | string | readonly string[]>
  ): express.Response {
    const headersObj =
      typeof reasonOrHeaders === 'object' && reasonOrHeaders !== null
        ? reasonOrHeaders
        : maybeHeaders;
    if (headersObj) {
      for (const [k, v] of Object.entries(headersObj)) {
        if (v !== undefined) res.setHeader(k, v);
      }
    }
    decideAndStart(statusCode);
    if (typeof reasonOrHeaders === 'string') {
      return origWriteHead(statusCode, reasonOrHeaders);
    }
    return origWriteHead(statusCode);
  } as typeof res.writeHead;

  res.write = function (
    chunk: unknown,
    encodingOrCb?: BufferEncoding | ((error: Error | null | undefined) => void),
    cb?: (error: Error | null | undefined) => void
  ): boolean {
    if (!decided) {
      res.writeHead(res.statusCode || 200);
    }
    if (gzipStream) {
      const ok =
        typeof encodingOrCb === 'function'
          ? gzipStream.write(chunk as Buffer, encodingOrCb)
          : encodingOrCb
            ? gzipStream.write(chunk as Buffer, encodingOrCb, cb)
            : gzipStream.write(chunk as Buffer);
      if (!ok) {
        gzipBackpressure = true;
      }
      return ok;
    }
    if (typeof encodingOrCb === 'function') {
      return origWrite(chunk, encodingOrCb);
    }
    return origWrite(chunk, encodingOrCb as BufferEncoding, cb);
  } as typeof res.write;

  res.end = function (
    chunkOrCb?: unknown,
    encodingOrCb?: BufferEncoding | (() => void),
    cb?: () => void
  ): express.Response {
    if (!decided) {
      res.writeHead(res.statusCode || 200);
    }
    if (gzipStream) {
      const finalCb =
        typeof chunkOrCb === 'function'
          ? (chunkOrCb as () => void)
          : typeof encodingOrCb === 'function'
            ? (encodingOrCb as () => void)
            : cb;
      if (finalCb) endCallbacks.push(finalCb);
      if (chunkOrCb !== undefined && typeof chunkOrCb !== 'function') {
        if (typeof encodingOrCb === 'string') {
          gzipStream.end(chunkOrCb as Buffer, encodingOrCb);
        } else {
          gzipStream.end(chunkOrCb as Buffer);
        }
      } else {
        gzipStream.end();
      }
      return res;
    }
    return origEnd(chunkOrCb, encodingOrCb as BufferEncoding, cb);
  } as typeof res.end;

  next();
}

async function startServer() {
  // Validate active database engine (PostgreSQL when DATABASE_URL is set, SQLite fallback otherwise)
  const activeEngine = await initDatabaseEngine();

  // Enforce stable SESSION_SECRET in production (uses isolated dev fallback in development)
  await assertAuthStartupConfig(IS_PROD);

  const app = express();
  const trustProxySetting = resolveTrustProxyConfig(process.env.TRUST_PROXY);
  const trustProxyEnabled = trustProxySetting !== false;
  app.set('trust proxy', trustProxySetting);
  app.disable('x-powered-by');
  app.use(gzipCompressionMiddleware);
  app.use(express.json({ limit: '600kb' }));

  // Basic security headers compatible with iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Track active API database operations and reject traffic during an active restore
  app.use('/api', (req, res, next) => {
    if (req.path === '/health' || req.path === '/admin/database/restore') {
      next();
      return;
    }

    if (isDatabaseRestoreInProgress()) {
      res.status(503).json({
        error: 'Database maintenance restore is in progress. Please retry in a moment.',
      });
      return;
    }

    beginDatabaseOperation();
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      endDatabaseOperation();
    };
    res.on('finish', release);
    res.on('close', release);
    next();
  });

  // =========================================================================
  // AUTH ROUTES
  // =========================================================================

  app.get(
    '/api/auth/status',
    asyncHandler(async (req, res) => {
      const token = extractBearerToken(req);
      const admin = token ? verifySessionToken(token) : null;
      const [initialized, setupPolicy] = await Promise.all([
        isAdminInitialized(),
        getSetupAuthPolicy(),
      ]);
      res.json({
        initialized,
        envManaged: isEnvManagedAdmin(),
        setupEnabled: setupPolicy.setupEnabled,
        setupTokenRequired: setupPolicy.setupTokenRequired,
        authenticated: Boolean(admin),
        admin: admin ? { email: admin.email, role: admin.role } : null,
      });
    })
  );

  app.post(
    '/api/auth/setup',
    asyncHandler(async (req, res) => {
      const ip = getClientIp(req);
      const limit = checkRateLimit(`setup:${ip}`);
      if (!limit.allowed) {
        res.status(429).json({
          error: `Too many setup attempts. Please try again in ${limit.retryAfterSeconds}s.`,
        });
        return;
      }

      const { email, password, setupToken } = req.body ?? {};
      if (typeof email !== 'string' || typeof password !== 'string') {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const headerSetupToken = req.headers['x-admin-setup-token'];
      const providedSetupToken =
        typeof setupToken === 'string'
          ? setupToken
          : typeof headerSetupToken === 'string'
            ? headerSetupToken
            : undefined;

      const result = await claimFirstAdmin(email, password, providedSetupToken);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      const token = createSessionToken(result.principal);
      res.status(201).json({
        token,
        admin: { email: result.principal.email, role: result.principal.role },
      });
    })
  );

  app.post(
    '/api/auth/login',
    asyncHandler(async (req, res) => {
      const ip = getClientIp(req);
      const limit = checkRateLimit(`login:${ip}`);
      if (!limit.allowed) {
        res.status(429).json({
          error: `Too many login attempts. Please try again in ${limit.retryAfterSeconds}s.`,
        });
        return;
      }

      const { email, password } = req.body ?? {};
      if (typeof email !== 'string' || typeof password !== 'string') {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      if (!(await isAdminInitialized())) {
        res.status(403).json({
          error: 'Platform administrator has not been initialized yet.',
        });
        return;
      }

      const principal = await authenticateAdmin(email, password);
      if (!principal) {
        res.status(401).json({ error: 'Invalid administrator email or password.' });
        return;
      }

      const token = createSessionToken(principal);
      res.json({
        token,
        admin: { email: principal.email, role: principal.role },
      });
    })
  );

  app.post(
    '/api/auth/change-password',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const { currentPassword, newPassword } = req.body ?? {};
      if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
        res.status(400).json({ error: 'Current password and new password are required.' });
        return;
      }
      const result = await changeAdminPassword(req.admin!.email, currentPassword, newPassword);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ success: true });
    })
  );

  // =========================================================================
  // PROTECTED ADMIN ROUTES
  // =========================================================================

  app.get(
    '/api/admin/overview',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      res.json(await getOverviewMetrics());
    })
  );

  app.get(
    '/api/admin/businesses',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const statusRaw = typeof req.query.status === 'string' ? req.query.status : 'all';
      const status =
        statusRaw === 'active' || statusRaw === 'inactive' ? statusRaw : 'all';
      const includePhotos = req.query.summary !== '1';

      res.json({
        businesses: await listBusinesses({ search, category, status, includePhotos }),
      });
    })
  );

  app.get(
    '/api/admin/businesses/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id || '').trim();
      if (!/^[a-zA-Z0-9_-]{4,64}$/.test(id)) {
        res.status(400).json({ error: 'Invalid business ID.' });
        return;
      }
      const business = await getBusinessById(id);
      if (!business) {
        res.status(404).json({ error: 'Business not found.' });
        return;
      }
      res.json({
        business,
        dailyStats: await getDailyStats(14, business.id),
      });
    })
  );

  app.post(
    '/api/admin/businesses',
    requireAdmin,
    asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 300) : '';
    const googleReviewUrl =
      typeof body.googleReviewUrl === 'string' ? body.googleReviewUrl.trim() : '';
    const active = typeof body.active === 'boolean' ? body.active : true;
    const customKeywords = sanitizeKeywords(body.customKeywords);
    const disabledKeywords = sanitizeKeywords(body.disabledKeywords);

    if (name.length < 2 || name.length > 120) {
      res.status(400).json({ error: 'Business name must be between 2 and 120 characters.' });
      return;
    }

    if (!(BUSINESS_CATEGORIES as readonly string[]).includes(category)) {
      res.status(400).json({ error: 'Select a valid business category.' });
      return;
    }

    const urlCheck = validateGoogleReviewUrl(googleReviewUrl);
    if (!urlCheck.valid || !urlCheck.normalized) {
      res.status(400).json({ error: urlCheck.error || 'Invalid Google Review URL.' });
      return;
    }

    const connectCheck = validateConnectLinksPayload(body.connectLinks);
    if (!connectCheck.valid || !connectCheck.config) {
      res.status(400).json({ error: connectCheck.error || 'Invalid Connect With Us links.' });
      return;
    }

    const profilePhotoCheck = validateBusinessImageUrl(body.profilePhotoUrl);
    if (!profilePhotoCheck.valid) {
      res.status(400).json({ error: profilePhotoCheck.error || 'Invalid profile photo.' });
      return;
    }

    const headerPhotoCheck = validateBusinessImageUrl(body.headerPhotoUrl);
    if (!headerPhotoCheck.valid) {
      res.status(400).json({ error: headerPhotoCheck.error || 'Invalid header cover photo.' });
      return;
    }

    let explicitSlug: string | undefined;
    if (body.slug !== undefined && body.slug !== null && body.slug !== '') {
      if (typeof body.slug !== 'string') {
        res.status(400).json({ error: 'Business slug must be a string.' });
        return;
      }
      const normalizedSlug = body.slug.trim().toLowerCase();
      if (!isValidSlug(normalizedSlug) || isReservedSlug(normalizedSlug)) {
        res.status(400).json({
          error:
            'Slug must be 3–65 lowercase letters, numbers, or hyphens and cannot use a reserved system path.',
        });
        return;
      }
      explicitSlug = normalizedSlug;
    }

    try {
      const created = await createBusiness({
        name,
        category: category as BusinessCategory,
        description,
        googleReviewUrl: urlCheck.normalized,
        profilePhotoUrl: profilePhotoCheck.normalized,
        headerPhotoUrl: headerPhotoCheck.normalized,
        slug: explicitSlug,
        customKeywords,
        disabledKeywords,
        connectLinks: connectCheck.config,
        active,
      });

      res.status(201).json({ business: created });
    } catch (err) {
      if (isSlugConflictError(err)) {
        res.status(409).json({
          error: 'This business slug is already in use. Choose a unique slug.',
        });
        return;
      }
      throw err;
    }
    })
  );

  app.patch(
    '/api/admin/businesses/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
    const id = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,64}$/.test(id)) {
      res.status(400).json({ error: 'Invalid business ID.' });
      return;
    }

    const existing = await getBusinessById(id);
    if (!existing) {
      res.status(404).json({ error: 'Business not found.' });
      return;
    }

    const body = req.body ?? {};

    // Protect immutable business identity during ordinary updates
    if (body.id !== undefined && String(body.id).trim() !== existing.id) {
      res.status(400).json({
        error: 'Business ID is permanent and cannot be modified.',
      });
      return;
    }

    if (body.slug !== undefined) {
      if (typeof body.slug !== 'string' || body.slug.trim().toLowerCase() !== existing.slug) {
        res.status(400).json({
          error:
            'Business slug is permanent and cannot be changed during ordinary updates so existing QR codes and NFC cards continue working.',
        });
        return;
      }
    }

    const patch: Parameters<typeof updateBusiness>[1] = {};

    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 120) {
        res.status(400).json({ error: 'Business name must be between 2 and 120 characters.' });
        return;
      }
      patch.name = body.name.trim();
    }

    if (body.category !== undefined) {
      if (
        typeof body.category !== 'string' ||
        !(BUSINESS_CATEGORIES as readonly string[]).includes(body.category)
      ) {
        res.status(400).json({ error: 'Select a valid business category.' });
        return;
      }
      patch.category = body.category as BusinessCategory;
    }

    if (body.description !== undefined) {
      if (typeof body.description !== 'string' || body.description.length > 300) {
        res.status(400).json({ error: 'Description must be 300 characters or fewer.' });
        return;
      }
      patch.description = body.description.trim();
    }

    if (body.googleReviewUrl !== undefined) {
      if (typeof body.googleReviewUrl !== 'string') {
        res.status(400).json({ error: 'Invalid Google Review URL.' });
        return;
      }
      const urlCheck = validateGoogleReviewUrl(body.googleReviewUrl);
      if (!urlCheck.valid || !urlCheck.normalized) {
        res.status(400).json({ error: urlCheck.error || 'Invalid Google Review URL.' });
        return;
      }
      patch.googleReviewUrl = urlCheck.normalized;
    }

    if (body.customKeywords !== undefined) {
      patch.customKeywords = sanitizeKeywords(body.customKeywords);
    }

    if (body.disabledKeywords !== undefined) {
      patch.disabledKeywords = sanitizeKeywords(body.disabledKeywords);
    }

    if (body.connectLinks !== undefined) {
      const connectCheck = validateConnectLinksPayload(body.connectLinks);
      if (!connectCheck.valid || !connectCheck.config) {
        res.status(400).json({ error: connectCheck.error || 'Invalid Connect With Us links.' });
        return;
      }
      patch.connectLinks = connectCheck.config;
    }

    if (body.profilePhotoUrl !== undefined) {
      const profilePhotoCheck = validateBusinessImageUrl(body.profilePhotoUrl);
      if (!profilePhotoCheck.valid) {
        res.status(400).json({ error: profilePhotoCheck.error || 'Invalid profile photo.' });
        return;
      }
      patch.profilePhotoUrl = profilePhotoCheck.normalized;
    }

    if (body.headerPhotoUrl !== undefined) {
      const headerPhotoCheck = validateBusinessImageUrl(body.headerPhotoUrl);
      if (!headerPhotoCheck.valid) {
        res.status(400).json({ error: headerPhotoCheck.error || 'Invalid header cover photo.' });
        return;
      }
      patch.headerPhotoUrl = headerPhotoCheck.normalized;
    }

    if (body.active !== undefined) {
      if (typeof body.active !== 'boolean') {
        res.status(400).json({ error: 'Active status must be a boolean.' });
        return;
      }
      patch.active = body.active;
    }

    const updated = await updateBusiness(id, patch);
    if (!updated) {
      res.status(404).json({ error: 'Business not found.' });
      return;
    }

    res.json({ business: updated });
    })
  );

  // Explicit, confirmation-gated admin-only slug change action (prevents accidental changes & collisions)
  app.post(
    '/api/admin/businesses/:id/slug',
    requireAdmin,
    asyncHandler(async (req, res) => {
    const id = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,64}$/.test(id)) {
      res.status(400).json({ error: 'Invalid business ID.' });
      return;
    }

    const existing = await getBusinessById(id);
    if (!existing) {
      res.status(404).json({ error: 'Business not found.' });
      return;
    }

    const body = req.body ?? {};
    if (body.confirmSlugChange !== true) {
      res.status(400).json({
        error:
          'Explicit confirmation (confirmSlugChange: true) is required before changing a permanent business slug.',
      });
      return;
    }

    const currentSlug =
      typeof body.currentSlug === 'string' ? body.currentSlug.trim().toLowerCase() : '';
    if (!currentSlug || currentSlug !== existing.slug) {
      res.status(400).json({
        error: 'Provided currentSlug does not match this business. Slug change aborted.',
      });
      return;
    }

    const newSlug = typeof body.newSlug === 'string' ? body.newSlug.trim().toLowerCase() : '';
    if (!isValidSlug(newSlug) || isReservedSlug(newSlug)) {
      res.status(400).json({
        error:
          'New slug must be 3–65 lowercase letters, numbers, or hyphens and cannot use a reserved system path.',
      });
      return;
    }

    try {
      const updated = await updateBusinessSlug(id, newSlug);
      if (!updated) {
        res.status(404).json({ error: 'Business not found.' });
        return;
      }
      res.json({ business: updated });
    } catch (err) {
      if (isSlugConflictError(err)) {
        res.status(409).json({
          error: 'This slug is already in use by another business. Choose a unique slug.',
        });
        return;
      }
      throw err;
    }
    })
  );

  app.delete(
    '/api/admin/businesses/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
    const id = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,64}$/.test(id)) {
      res.status(400).json({ error: 'Invalid business ID.' });
      return;
    }

    const headerConfirm = req.headers['x-confirm-business-slug'];
    const confirmSlug =
      typeof req.body?.confirmSlug === 'string'
        ? req.body.confirmSlug.trim()
        : typeof headerConfirm === 'string'
          ? headerConfirm.trim()
          : '';

    if (!confirmSlug) {
      res.status(400).json({
        error:
          'Deletion confirmation is required. Provide confirmSlug matching the business slug to permanently delete this business and its usage history.',
      });
      return;
    }

    const result = await deleteBusinessWithSlugConfirmation(id, confirmSlug);
    if (!result.ok) {
      if (result.reason === 'not_found') {
        res.status(404).json({ error: 'Business not found.' });
        return;
      }
      res.status(400).json({
        error:
          'Deletion confirmation slug did not match this business. Business record and usage history were preserved.',
      });
      return;
    }

    res.json({ success: true });
    })
  );

  app.get(
    '/api/admin/settings',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const [stored, databaseConnected] = await Promise.all([
        getAllSettings(),
        isDatabaseHealthy(),
      ]);
      const detectedOrigin = detectRequestOrigin(req, trustProxyEnabled);
      const settings: PlatformSettings = {
        brandName: stored.brandName || 'TAPNEXX',
        tagline: stored.tagline || 'One Tap. Endless Possibilities.',
        publicAppUrl:
          normalizePublicAppUrl(stored.publicAppUrl) ||
          normalizePublicAppUrl(process.env.APP_URL) ||
          '',
        detectedOrigin,
        adminEmail: req.admin!.email,
        adminRole: 'Platform Administrator',
        envManagedAuth: isEnvManagedAdmin(),
        aiConfigured: isGeminiConfigured(),
        aiModel: GEMINI_REVIEW_MODEL,
        rateLimitPerWindow: RATE_LIMIT_MAX_REQUESTS,
        rateLimitWindowMinutes: Math.round(RATE_LIMIT_WINDOW_MS / 60000),
        databaseEngine: getActiveDatabaseEngineLabel(),
        databaseConnected,
        firebaseConfigured: false,
        privacyZeroReviewStorage: true,
      };
      res.json({ settings });
    })
  );

  app.patch(
    '/api/admin/settings',
    requireAdmin,
    asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const updates: Record<string, string> = {};

    if (body.brandName !== undefined) {
      if (typeof body.brandName !== 'string' || body.brandName.trim().length < 2 || body.brandName.trim().length > 60) {
        res.status(400).json({ error: 'Brand name must be between 2 and 60 characters.' });
        return;
      }
      updates.brandName = body.brandName.trim();
    }

    if (body.tagline !== undefined) {
      if (typeof body.tagline !== 'string' || body.tagline.trim().length < 2 || body.tagline.trim().length > 120) {
        res.status(400).json({ error: 'Tagline must be between 2 and 120 characters.' });
        return;
      }
      updates.tagline = body.tagline.trim();
    }

    if (body.publicAppUrl !== undefined) {
      if (typeof body.publicAppUrl !== 'string') {
        res.status(400).json({ error: 'Application URL must be a string.' });
        return;
      }
      const trimmed = body.publicAppUrl.trim().replace(/\/+$/, '');
      if (trimmed !== '') {
        try {
          const parsed = new URL(trimmed);
          if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
            res.status(400).json({ error: 'Application URL must use http:// or https://.' });
            return;
          }
        } catch {
          res.status(400).json({ error: 'Enter a valid Application URL (e.g. https://yourdomain.com).' });
          return;
        }
      }
      updates.publicAppUrl = trimmed;
    }

    if (Object.keys(updates).length > 0) {
      await saveSettings(updates);
    }

    const stored = await getAllSettings();
    res.json({
      success: true,
      brandName: stored.brandName || 'TAPNEXX',
      tagline: stored.tagline || 'One Tap. Endless Possibilities.',
      publicAppUrl: stored.publicAppUrl || '',
    });
    })
  );

  // =========================================================================
  // ADMIN-ONLY REDACTED DATA EXPORT & SQLITE ARCHIVE ROUTES
  // =========================================================================

  app.get(
    '/api/admin/database/backup/download',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      try {
        const exported = await exportVerifiedRedactedJsonBackup();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${exported.downloadFilename}"`
        );
        res.setHeader('Content-Length', String(exported.sizeBytes));
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        res.setHeader('X-Backup-Integrity', 'ok');
        res.setHeader('X-Backup-Scope', 'redacted-data-export');
        res.send(exported.jsonText);
      } catch (err) {
        console.error('Redacted database export error:', sanitizeErrorForLogs(err));
        const restoreBusy = isDatabaseRestoreInProgress();
        res.status(restoreBusy ? 503 : 500).json({
          error: restoreBusy
            ? 'Database maintenance restore is in progress. Please retry in a moment.'
            : 'Unable to generate verified redacted JSON export. Please try again.',
        });
      }
    })
  );

  app.get(
    '/api/admin/database/backups',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      try {
        res.json(await listLocalBackups());
      } catch (err) {
        console.error('Database backup list error:', sanitizeErrorForLogs(err));
        res.status(500).json({
          error: 'Unable to list database backups.',
        });
      }
    })
  );

  app.post(
    '/api/admin/database/restore',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const body = req.body ?? {};
      const backupFilename =
        typeof body.backupFilename === 'string' ? body.backupFilename.trim() : '';
      const confirmRestore = body.confirmRestore === true;

      if (!confirmRestore) {
        res.status(400).json({
          error: 'Explicit confirmation (confirmRestore: true) is required before restoring.',
        });
        return;
      }

      if (!backupFilename) {
        res.status(400).json({ error: 'Select a valid backup filename to restore.' });
        return;
      }

      const result = await restoreLocalSqliteBackup(backupFilename);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.json({
        success: true,
        restoredFrom: result.restoredFrom,
        preRestoreBackup: result.preRestoreBackup,
      });
    })
  );

  // =========================================================================
  // PUBLIC CUSTOMER ROUTES (Zero auth required, zero admin info exposed)
  // =========================================================================

  app.get(
    '/api/public/business/:slug',
    asyncHandler(async (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    if (!isValidSlug(slug)) {
      res.status(404).json({ error: 'Business not found.' });
      return;
    }

    const [business, settings] = await Promise.all([
      getPublicBusinessBySlug(slug),
      getAllSettings(),
    ]);
    const brandName = settings.brandName || 'TAPNEXX';
    const tagline = settings.tagline || 'One Tap. Endless Possibilities.';

    if (!business) {
      res.status(404).json({ error: 'Business not found.', brandName, tagline });
      return;
    }

    if (!business.active) {
      res.json({
        business: {
          id: business.id,
          name: business.name,
          category: business.category,
          description: '',
          googleReviewUrl: '',
          profilePhotoUrl: business.profilePhotoUrl,
          headerPhotoUrl: business.headerPhotoUrl,
          slug: business.slug,
          customKeywords: [],
          disabledKeywords: [],
          connectLinks: createDefaultConnectLinks(),
          active: false,
          brandName,
          tagline,
          aiAvailable: false,
        },
      });
      return;
    }

    res.json({
      business: {
        id: business.id,
        name: business.name,
        category: business.category,
        description: business.description,
        googleReviewUrl: business.googleReviewUrl,
        profilePhotoUrl: business.profilePhotoUrl,
        headerPhotoUrl: business.headerPhotoUrl,
        slug: business.slug,
        customKeywords: business.customKeywords,
        disabledKeywords: business.disabledKeywords,
        connectLinks: buildPublicConnectLinks(business.connectLinks),
        active: true,
        brandName,
        tagline,
        aiAvailable: isGeminiConfigured(),
      },
    });

    // Record anonymous daily page visit asynchronously so customer response is never blocked by DB write latency
    if (req.query.preview !== '1') {
      const businessId = business.id;
      setImmediate(() => {
        if (isDatabaseRestoreInProgress()) return;
        beginDatabaseOperation();
        void incrementBusinessVisit(businessId)
          .catch((err) => {
            console.error('Visit increment warning:', sanitizeErrorForLogs(err));
          })
          .finally(() => {
            endDatabaseOperation();
          });
      });
    }
    })
  );

  app.post(
    '/api/public/generate-review',
    asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
    const experience = typeof body.experience === 'string' ? body.experience.trim() : '';
    const selectedKeywords = sanitizeKeywords(body.selectedKeywords).slice(0, 12);
    const regenerate = Boolean(body.regenerate);
    const style: ReviewWritingStyle = isValidReviewStyle(body.style) ? body.style : 'natural';
    const language: SupportedLanguage = isValidLanguage(body.language) ? body.language : 'en';
    const previousDraft =
      typeof body.previousDraft === 'string' ? body.previousDraft.trim().slice(0, 1500) : undefined;

    if (!isValidSlug(slug)) {
      res.status(400).json({ error: 'Invalid business link.' });
      return;
    }

    const business = await getPublicBusinessBySlug(slug);
    if (!business) {
      res.status(404).json({ error: 'Business not found.' });
      return;
    }

    if (!business.active) {
      res.status(403).json({ error: 'This review page is currently unavailable.' });
      return;
    }

    // Validate meaningful customer input
    const wordCount = experience.split(/\s+/).filter(Boolean).length;
    if (experience.length < 10 || wordCount < 2) {
      res.status(400).json({
        error:
          'Please share a little more detail about your experience (at least a few words) so we can help put it into words accurately.',
      });
      return;
    }

    if (experience.length > 2000) {
      res.status(400).json({
        error: 'Please keep your description under 2,000 characters.',
      });
      return;
    }

    const ip = getClientIp(req);
    const limit = checkRateLimit(`gen:${ip}`);
    if (!limit.allowed) {
      res.status(429).json({
        error: `You have reached the temporary generation limit. Please wait ${limit.retryAfterSeconds} seconds or write your review directly.`,
      });
      return;
    }

    if (!isGeminiConfigured()) {
      res.status(503).json({
        error:
          'AI review assistance is not yet configured on the server. Please configure GEMINI_API_KEY in server secrets, or write and copy your own review directly.',
      });
      return;
    }

    try {
      const result = await generateHonestReview({
        businessName: business.name,
        category: business.category,
        customerExperience: experience,
        selectedKeywords,
        style,
        language,
        regenerate,
        previousDraft,
      });

      // Record ONLY anonymous aggregate generation count — never store customer text or drafts
      await incrementBusinessGeneration(business.id);

      res.json({ review: result.review, style: result.style, language: result.language });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const lower = msg.toLowerCase();
      console.error('Gemini review generation error:', msg);

      if (res.headersSent) {
        return;
      }

      if (msg.includes('GEMINI_NOT_CONFIGURED')) {
        res.status(503).json({
          error: 'AI review assistance is not configured on the server.',
        });
        return;
      }
      if (
        msg.includes('GEMINI_TIMEOUT') ||
        msg.includes('AbortError') ||
        msg.includes('ETIMEDOUT') ||
        msg.includes('DEADLINE_EXCEEDED') ||
        lower.includes('timed out')
      ) {
        res.status(504).json({
          error:
            'AI review generation took too long to respond. Please try again, or use your own words directly.',
        });
        return;
      }
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'The AI service is currently busy. Please try again in a moment.',
        });
        return;
      }
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        res.status(502).json({
          error:
            'AI service authentication failed. The platform administrator should verify the Gemini API key in server secrets.',
        });
        return;
      }
      if (
        msg.includes('ECONNRESET') ||
        msg.includes('ENOTFOUND') ||
        msg.includes('EAI_AGAIN') ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        lower.includes('fetch failed')
      ) {
        res.status(503).json({
          error:
            'The AI service is temporarily unavailable. Please try again in a moment, or use your own words directly.',
        });
        return;
      }

      res.status(502).json({
        error: 'Could not generate a review right now. Please try again or edit your experience directly.',
      });
    }
    })
  );

  // Database-backed health probe for startup and deployment readiness checks
  app.get(
    '/api/health',
    asyncHandler(async (_req, res) => {
      const dbCheck = await checkDatabaseReadiness();
      const engine = getActiveDatabaseEngine();
      if (!dbCheck.ok) {
        res.status(503).json({
          status: 'error',
          database: 'unavailable',
          engine,
        });
        return;
      }
      res.json({
        status: 'ok',
        database: 'ready',
        engine,
      });
    })
  );

  // Return JSON 404 for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Never expose database files, backup directories, server source, source maps, configs, or .env files publicly
  app.use((req, res, next) => {
    let decodedPath = req.path;
    try {
      decodedPath = decodeURIComponent(req.path);
    } catch {
      res.status(400).send('Bad Request');
      return;
    }
    if (isBlockedPublicPath(decodedPath, IS_PROD)) {
      res.status(404).send('Not Found');
      return;
    }
    next();
  });

  // =========================================================================
  // FRONTEND SERVING (Vite dev middleware OR production dist)
  // =========================================================================

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      '/assets',
      express.static(path.join(DIST_DIR, 'assets'), {
        dotfiles: 'deny',
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(express.static(DIST_DIR, { dotfiles: 'deny', index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => {
      if (fs.existsSync(DIST_INDEX)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(DIST_INDEX);
      } else {
        res.status(500).send('Application build not found.');
      }
    });
  }

  // Centralized Express error handler — ensures safe JSON errors, proper HTTP statuses,
  // and zero stack traces or internal file paths in client responses.
  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (res.headersSent) {
        next(err);
        return;
      }

      const errObj = err as {
        status?: number;
        statusCode?: number;
        type?: string;
        name?: string;
        expose?: boolean;
      };
      const isApiRequest =
        req.originalUrl === '/api' || req.originalUrl.startsWith('/api/');

      let status = 500;
      let clientMessage = 'An internal server error occurred. Please try again.';

      if (errObj?.type === 'entity.parse.failed') {
        status = 400;
        clientMessage = 'Invalid JSON request body.';
      } else if (errObj?.type === 'entity.too.large') {
        status = 413;
        clientMessage = 'Request payload is too large.';
      } else if (err instanceof URIError) {
        status = 400;
        clientMessage = 'Malformed request URL.';
      } else {
        const candidateStatus =
          typeof errObj?.status === 'number'
            ? errObj.status
            : typeof errObj?.statusCode === 'number'
              ? errObj.statusCode
              : 500;
        if (candidateStatus >= 400 && candidateStatus < 500) {
          status = candidateStatus;
          clientMessage =
            status === 400
              ? 'Invalid request.'
              : status === 401
                ? 'Authentication required.'
                : status === 403
                  ? 'Access denied.'
                  : status === 404
                    ? 'Resource not found.'
                    : status === 413
                      ? 'Request payload is too large.'
                      : status === 429
                        ? 'Too many requests. Please try again later.'
                        : 'Request could not be processed.';
        }
      }

      console.error(
        `[HTTP ${status}] ${req.method} ${req.originalUrl.split('?')[0]} — ${sanitizeErrorForLogs(err)}`
      );

      if (isApiRequest || req.accepts('json') === 'json') {
        res.status(status).json({ error: clientMessage });
        return;
      }

      res.status(status).type('text/plain').send(clientMessage);
    }
  );

  await startLocalSqliteBackupsIfApplicable();

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `TAPNEXX running on http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'}, db: ${activeEngine})`
    );
  });

  let shuttingDown = false;
  const handleShutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(
      `Received ${signal}. Closing HTTP server and ${
        activeEngine === 'postgresql'
          ? 'PostgreSQL connection pool'
          : 'checkpointing SQLite database'
      }...`
    );

    stopLocalSqliteBackupsIfApplicable();

    const forceExitTimer = setTimeout(() => {
      void closeDatabase().finally(() => process.exit(0));
    }, 5000);
    forceExitTimer.unref();

    server.close(() => {
      clearTimeout(forceExitTimer);
      void closeDatabase().finally(() => process.exit(0));
    });
  };

  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));
}

startServer().catch(async (err) => {
  stopLocalSqliteBackupsIfApplicable();
  await closeDatabase();
  console.error('Failed to start TAPNEXX server:', sanitizeErrorForLogs(err));
  process.exit(1);
});
