import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  getAdminByEmail,
  getAdminCount,
  getFirstAdmin,
  insertInitialAdmin,
  updateAdminPassword,
} from './database.ts';

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MIN_SESSION_SECRET_LENGTH = 32;
const MIN_SETUP_TOKEN_LENGTH = 24;

const DISALLOWED_PLACEHOLDER_SECRETS = new Set([
  'changeme',
  'change-me',
  'secret',
  'session_secret',
  'my_session_secret',
  'your_session_secret',
  'admin_setup_token',
  'my_setup_token',
  'setup_token',
  'replace_me',
  'default',
  'password',
]);

// Clearly separated development-only fallback secret (never used in production)
let devFallbackSigningSecret: string | null = null;
// One-time in-memory latch (belt-and-suspenders alongside atomic SQLite admin count check)
let initialSetupConsumed = false;

function validateSecretStrength(
  raw: string | undefined,
  envName: string,
  minLength: number
): {
  valid: boolean;
  secret?: string;
  reason?: string;
} {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) {
    return {
      valid: false,
      reason: `${envName} environment variable is not set.`,
    };
  }
  if (trimmed.length < minLength) {
    return {
      valid: false,
      reason: `${envName} must be at least ${minLength} characters long.`,
    };
  }
  const lower = trimmed.toLowerCase();
  if (DISALLOWED_PLACEHOLDER_SECRETS.has(lower)) {
    return {
      valid: false,
      reason: `${envName} cannot be a placeholder value.`,
    };
  }
  // Reject trivial low-entropy secrets (e.g. a single repeated character or fewer than 8 distinct chars)
  if (new Set(trimmed).size < 8) {
    return {
      valid: false,
      reason: `${envName} has insufficient entropy. Use a cryptographically random value.`,
    };
  }
  return { valid: true, secret: trimmed };
}

function validateConfiguredSessionSecret(raw: string | undefined): {
  valid: boolean;
  secret?: string;
  reason?: string;
} {
  return validateSecretStrength(raw, 'SESSION_SECRET', MIN_SESSION_SECRET_LENGTH);
}

let activeSigningSecret: string | null = null;
let productionModeEnforced = process.env.NODE_ENV === 'production';

function initializeSigningSecret(isProduction: boolean): void {
  productionModeEnforced = isProduction;
  const check = validateConfiguredSessionSecret(process.env.SESSION_SECRET);

  if (check.valid && check.secret) {
    activeSigningSecret = check.secret;
  } else if (isProduction) {
    throw new Error(
      `Invalid production authentication configuration: ${check.reason} ` +
        'Set a stable random SESSION_SECRET (at least 32 characters, e.g., generated via "openssl rand -hex 32") before starting TAPNEXX in production.'
    );
  } else {
    if (!devFallbackSigningSecret) {
      devFallbackSigningSecret = crypto.randomBytes(32).toString('hex');
    }
    activeSigningSecret = devFallbackSigningSecret;
    if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0) {
      console.warn(
        `Development warning: ${check.reason} Using temporary development fallback signing key.`
      );
    }
  }
}

export async function assertAuthStartupConfig(isProduction: boolean): Promise<void> {
  initializeSigningSecret(isProduction);

  // Warn operators if ADMIN_SETUP_TOKEN is set to a weak value while uninitialized
  if (process.env.ADMIN_SETUP_TOKEN && process.env.ADMIN_SETUP_TOKEN.trim().length > 0) {
    let initialized = false;
    try {
      initialized = await isAdminInitialized();
    } catch {
      // Database may not be reachable yet during startup checks; still validate configured token strength.
      initialized = isEnvManagedAdmin();
    }
    if (!initialized) {
      const tokenCheck = validateSecretStrength(
        process.env.ADMIN_SETUP_TOKEN,
        'ADMIN_SETUP_TOKEN',
        MIN_SETUP_TOKEN_LENGTH
      );
      if (!tokenCheck.valid) {
        console.warn(`Setup authorization warning: ${tokenCheck.reason}`);
      }
    }
  }
}

function getSigningSecret(): string {
  if (activeSigningSecret) {
    return activeSigningSecret;
  }
  initializeSigningSecret(productionModeEnforced);
  return activeSigningSecret!;
}

export interface AdminPrincipal {
  email: string;
  role: 'super_admin';
  envManaged: boolean;
}

declare module 'express-serve-static-core' {
  interface Request {
    admin?: AdminPrincipal;
  }
}

export function isEnvManagedAdmin(): boolean {
  return Boolean(
    process.env.ADMIN_EMAIL &&
      process.env.ADMIN_EMAIL.trim() &&
      process.env.ADMIN_PASSWORD &&
      process.env.ADMIN_PASSWORD.trim().length >= 8
  );
}

export async function isAdminInitialized(): Promise<boolean> {
  if (isEnvManagedAdmin()) return true;
  return (await getAdminCount()) > 0;
}

export interface SetupAuthPolicy {
  setupEnabled: boolean;
  setupTokenRequired: boolean;
}

export async function getSetupAuthPolicy(): Promise<SetupAuthPolicy> {
  if (initialSetupConsumed || (await isAdminInitialized())) {
    return {
      setupEnabled: false,
      setupTokenRequired: false,
    };
  }

  const rawToken = process.env.ADMIN_SETUP_TOKEN?.trim() ?? '';
  if (rawToken.length > 0) {
    const check = validateSecretStrength(
      rawToken,
      'ADMIN_SETUP_TOKEN',
      MIN_SETUP_TOKEN_LENGTH
    );
    return {
      setupEnabled: check.valid,
      setupTokenRequired: true,
    };
  }

  // In production, unauthenticated public first-admin setup is always locked unless
  // an operator explicitly configures a strong one-time ADMIN_SETUP_TOKEN (or ADMIN_EMAIL/ADMIN_PASSWORD).
  if (productionModeEnforced) {
    return {
      setupEnabled: false,
      setupTokenRequired: true,
    };
  }

  return {
    setupEnabled: true,
    setupTokenRequired: false,
  };
}

export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

function verifyScryptPassword(password: string, storedHash: string, salt: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(storedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeStringCompare(a: string, b: string): boolean {
  const aBuf = crypto.createHash('sha256').update(a).digest();
  const bBuf = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export function createSessionToken(principal: AdminPrincipal): string {
  const payload = {
    email: principal.email,
    role: principal.role,
    envManaged: principal.envManaged,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signingSecret = getSigningSecret();
  const sig = crypto
    .createHmac('sha256', signingSecret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): AdminPrincipal | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const signingSecret = getSigningSecret();
  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      email?: string;
      role?: string;
      envManaged?: boolean;
      exp?: number;
    };
    if (
      !payload.email ||
      payload.role !== 'super_admin' ||
      typeof payload.exp !== 'number' ||
      Date.now() > payload.exp
    ) {
      return null;
    }
    return {
      email: payload.email,
      role: 'super_admin',
      envManaged: Boolean(payload.envManaged),
    };
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  const principal = verifySessionToken(token);
  if (!principal) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.admin = principal;
  next();
}

export async function authenticateAdmin(
  email: string,
  password: string
): Promise<AdminPrincipal | null> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) return null;

  // Environment-configured credentials take precedence when set.
  if (isEnvManagedAdmin()) {
    const envEmail = process.env.ADMIN_EMAIL!.trim().toLowerCase();
    const envPassword = process.env.ADMIN_PASSWORD!.trim();
    if (
      timingSafeStringCompare(normalizedEmail, envEmail) &&
      timingSafeStringCompare(password, envPassword)
    ) {
      return { email: envEmail, role: 'super_admin', envManaged: true };
    }
    return null;
  }

  const record = await getAdminByEmail(normalizedEmail);
  if (!record) return null;

  if (!verifyScryptPassword(password, record.password_hash, record.salt)) {
    return null;
  }

  return { email: record.email, role: 'super_admin', envManaged: false };
}

export async function claimFirstAdmin(
  email: string,
  password: string,
  providedSetupToken?: string
): Promise<
  { ok: true; principal: AdminPrincipal } | { ok: false; status: number; error: string }
> {
  if (isEnvManagedAdmin()) {
    return {
      ok: false,
      status: 403,
      error: 'Administrator credentials are managed via server environment variables.',
    };
  }

  if (initialSetupConsumed || (await getAdminCount()) > 0) {
    initialSetupConsumed = true;
    return {
      ok: false,
      status: 403,
      error: 'An administrator account already exists. Public registration is disabled.',
    };
  }

  const policy = await getSetupAuthPolicy();
  if (!policy.setupEnabled) {
    return {
      ok: false,
      status: 403,
      error:
        'Initial administrator setup is disabled. Configure ADMIN_EMAIL and ADMIN_PASSWORD, or set a valid one-time ADMIN_SETUP_TOKEN (minimum 24 characters) in server environment variables.',
    };
  }

  if (policy.setupTokenRequired) {
    const configuredToken = process.env.ADMIN_SETUP_TOKEN?.trim() ?? '';
    const candidateToken =
      typeof providedSetupToken === 'string' ? providedSetupToken.trim() : '';
    if (!candidateToken || !timingSafeStringCompare(candidateToken, configuredToken)) {
      return {
        ok: false,
        status: 403,
        error: 'Invalid or missing one-time setup authorization token.',
      };
    }
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 160) {
    return { ok: false, status: 400, error: 'Enter a valid administrator email address.' };
  }

  if (password.length < 8 || password.length > 128) {
    return {
      ok: false,
      status: 400,
      error: 'Password must be between 8 and 128 characters.',
    };
  }

  const { hash, salt } = hashPassword(password);
  const created = await insertInitialAdmin(normalizedEmail, hash, salt);
  if (!created) {
    initialSetupConsumed = true;
    return {
      ok: false,
      status: 403,
      error: 'Administrator initialization has already been completed.',
    };
  }

  initialSetupConsumed = true;
  return {
    ok: true,
    principal: { email: created.email, role: 'super_admin', envManaged: false },
  };
}

export async function changeAdminPassword(
  email: string,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (isEnvManagedAdmin()) {
    return {
      ok: false,
      status: 400,
      error: 'Password is managed via ADMIN_PASSWORD environment variable.',
    };
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    return { ok: false, status: 400, error: 'New password must be 8–128 characters.' };
  }

  const record = (await getAdminByEmail(email)) || (await getFirstAdmin());
  if (!record || !verifyScryptPassword(currentPassword, record.password_hash, record.salt)) {
    return { ok: false, status: 401, error: 'Current password is incorrect.' };
  }

  const { hash, salt } = hashPassword(newPassword);
  await updateAdminPassword(record.email, hash, salt);
  return { ok: true };
}
