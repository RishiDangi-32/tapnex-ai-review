import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  backupLiveDatabaseTo,
  beginDatabaseOperation,
  checkDatabaseReadiness,
  closeDatabaseForMaintenance,
  DATA_DIR,
  DB_PATH,
  endDatabaseOperation,
  getActiveDatabaseOperationCount,
  isDatabaseRestoreInProgress,
  reopenDatabase,
  REQUIRED_TABLES,
  runDatabaseIntegrityCheck,
  setDatabaseRestoreInProgress,
} from './db.ts';

const DEFAULT_BACKUP_SUBDIR = 'backups';
const DEFAULT_RETENTION_COUNT = 7;
const DEFAULT_BACKUP_INTERVAL_HOURS = 24;
const SQLITE_HEADER_MAGIC = Buffer.from('SQLite format 3\0', 'utf8');

const SAFE_BACKUP_FILENAME_RE = /^[a-zA-Z0-9._-]{4,128}\.db$/;
const AUTO_BACKUP_FILENAME_RE =
  /^tapnex-auto-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.db$/;

const REQUIRED_TABLE_COLUMNS: Record<(typeof REQUIRED_TABLES)[number], readonly string[]> = {
  admins: ['id', 'email', 'password_hash', 'salt', 'role', 'created_at'],
  businesses: [
    'id',
    'name',
    'category',
    'google_review_url',
    'slug',
    'active',
    'created_at',
    'updated_at',
  ],
  usage_stats: ['business_id', 'date', 'page_visits', 'generation_count'],
  settings: ['key', 'value', 'updated_at'],
};

export type BackupKind = 'auto' | 'pre-restore' | 'manual' | 'legacy';

export interface BackupRecord {
  filename: string;
  sizeBytes: number;
  createdAt: string;
  kind: BackupKind;
}

export interface CreatedBackupResult {
  filename: string;
  filePath: string;
  sizeBytes: number;
  createdAt: string;
  integrityOk: true;
  kind: BackupKind;
}

export interface RetentionResult {
  retentionCount: number;
  kept: string[];
  deleted: string[];
  skippedInvalid: string[];
}

export interface RestoreResult {
  ok: true;
  restoredFrom: string;
  preRestoreBackup: string;
}

export interface RestoreErrorResult {
  ok: false;
  status: number;
  error: string;
}

let backupInProgress = false;
let backupLockChain: Promise<void> = Promise.resolve();
let startupBackupTimer: NodeJS.Timeout | null = null;
let periodicBackupTimer: NodeJS.Timeout | null = null;

export function resolveBackupDir(): string {
  const configured = process.env.BACKUP_DIR?.trim();
  const candidate = configured
    ? path.resolve(DATA_DIR, configured)
    : path.join(DATA_DIR, DEFAULT_BACKUP_SUBDIR);

  const normalizedDataDir = path.resolve(DATA_DIR);
  const normalizedCandidate = path.resolve(candidate);

  if (
    normalizedCandidate === normalizedDataDir ||
    !normalizedCandidate.startsWith(normalizedDataDir + path.sep) ||
    normalizedCandidate === path.resolve(DB_PATH)
  ) {
    throw new Error(
      'Invalid BACKUP_DIR configuration: backup directory must be a subdirectory strictly inside DATA_DIR.'
    );
  }

  return normalizedCandidate;
}

export function getBackupRetentionCount(): number {
  const raw = process.env.BACKUP_RETENTION_COUNT?.trim();
  if (!raw) return DEFAULT_RETENTION_COUNT;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return DEFAULT_RETENTION_COUNT;
  }
  return Math.min(365, Math.max(1, parsed));
}

export function getBackupIntervalHours(): number {
  const raw = process.env.BACKUP_INTERVAL_HOURS?.trim();
  if (!raw) return DEFAULT_BACKUP_INTERVAL_HOURS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_BACKUP_INTERVAL_HOURS;
  }
  return Math.min(720, Math.max(1, parsed));
}

export function isAutoBackupEnabled(): boolean {
  const raw = process.env.BACKUP_AUTO_ENABLED?.trim().toLowerCase();
  return raw !== 'false' && raw !== '0';
}

export function isBackupInProgress(): boolean {
  return backupInProgress;
}

function formatBackupTimestamp(date = new Date()): string {
  return date.toISOString().replace(/[:.]/g, '-');
}

function ensureBackupDirectories(): { backupDir: string; tempDir: string } {
  const backupDir = resolveBackupDir();
  const tempDir = path.join(backupDir, '.tmp');
  fs.mkdirSync(backupDir, { recursive: true });
  fs.mkdirSync(tempDir, { recursive: true });
  return { backupDir, tempDir };
}

function safeUnlink(filePath: string): void {
  try {
    fs.unlinkSync(filePath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      throw err;
    }
  }
}

function removeSqliteSidecars(dbFilePath: string): void {
  safeUnlink(`${dbFilePath}-wal`);
  safeUnlink(`${dbFilePath}-shm`);
}

function classifyBackupKind(filename: string): BackupKind {
  if (AUTO_BACKUP_FILENAME_RE.test(filename)) return 'auto';
  if (filename.startsWith('tapnex-pre-restore-')) return 'pre-restore';
  if (filename.startsWith('tapnex-manual-')) return 'manual';
  return 'legacy';
}

function verifyOpenedSqliteSchemaAndIntegrity(
  candidateDb: Database.Database
): { valid: true } | { valid: false; error: string } {
  const integrityRows = candidateDb.pragma('integrity_check') as Array<{
    integrity_check?: string;
  }>;
  if (integrityRows.length !== 1 || integrityRows[0]?.integrity_check !== 'ok') {
    return {
      valid: false,
      error: 'SQLite integrity check failed for the selected backup file.',
    };
  }

  const tableRows = candidateDb
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`)
    .all() as Array<{ name: string }>;
  const existingTables = new Set(tableRows.map((row) => row.name));

  for (const requiredTable of REQUIRED_TABLES) {
    if (!existingTables.has(requiredTable)) {
      return {
        valid: false,
        error: `Backup file is missing required table "${requiredTable}".`,
      };
    }

    const columns = candidateDb
      .prepare(`PRAGMA table_info("${requiredTable}")`)
      .all() as Array<{ name: string }>;
    const existingCols = new Set(columns.map((c) => c.name));
    for (const requiredCol of REQUIRED_TABLE_COLUMNS[requiredTable]) {
      if (!existingCols.has(requiredCol)) {
        return {
          valid: false,
          error: `Backup table "${requiredTable}" is missing required column "${requiredCol}".`,
        };
      }
    }
  }

  return { valid: true };
}

/**
 * Validates a backup file without mutating it by inspecting its SQLite header
 * and running PRAGMA integrity_check + TAPNEXX schema verification on a temporary copy.
 */
export function validateBackupFile(
  candidatePath: string
): { valid: true } | { valid: false; error: string } {
  let stats: fs.Stats;
  try {
    stats = fs.lstatSync(candidatePath);
  } catch {
    return { valid: false, error: 'Selected backup file does not exist.' };
  }

  if (stats.isSymbolicLink() || !stats.isFile()) {
    return { valid: false, error: 'Selected backup path is not a regular file.' };
  }

  if (stats.size < 100) {
    return { valid: false, error: 'Backup file is empty or truncated.' };
  }

  // Verify SQLite magic header bytes before opening
  let fd: number | null = null;
  try {
    fd = fs.openSync(candidatePath, 'r');
    const header = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, header, 0, 16, 0);
    if (bytesRead < 16 || !header.equals(SQLITE_HEADER_MAGIC)) {
      return { valid: false, error: 'Selected file is not a valid SQLite database.' };
    }
  } catch {
    return { valid: false, error: 'Unable to read the selected backup file.' };
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore close error
      }
    }
  }

  const { tempDir } = ensureBackupDirectories();
  const validationCopyPath = path.join(
    tempDir,
    `validate-${crypto.randomBytes(8).toString('hex')}.db`
  );

  let tempDb: Database.Database | null = null;
  try {
    fs.copyFileSync(candidatePath, validationCopyPath);
    tempDb = new Database(validationCopyPath);
    tempDb.pragma('journal_mode = DELETE');
    return verifyOpenedSqliteSchemaAndIntegrity(tempDb);
  } catch (err) {
    return {
      valid: false,
      error: `Backup validation failed: ${err instanceof Error ? err.message : 'corrupted SQLite file'}`,
    };
  } finally {
    if (tempDb) {
      try {
        tempDb.close();
      } catch {
        // Ignore close error
      }
    }
    safeUnlink(validationCopyPath);
    removeSqliteSidecars(validationCopyPath);
  }
}

async function createVerifiedBackupAtTempPath(tempPath: string): Promise<void> {
  await backupLiveDatabaseTo(tempPath);

  let verifyDb: Database.Database | null = null;
  try {
    verifyDb = new Database(tempPath);
    // Normalize the standalone backup to rollback-journal mode so it needs no WAL/SHM sidecars
    verifyDb.pragma('journal_mode = DELETE');
    const check = verifyOpenedSqliteSchemaAndIntegrity(verifyDb);
    if (!check.valid) {
      throw new Error(check.error);
    }
  } catch (err) {
    if (verifyDb) {
      try {
        verifyDb.close();
      } catch {
        // Ignore close error
      }
      verifyDb = null;
    }
    safeUnlink(tempPath);
    removeSqliteSidecars(tempPath);
    throw err;
  } finally {
    if (verifyDb) {
      try {
        verifyDb.close();
      } catch {
        // Ignore close error
      }
    }
    removeSqliteSidecars(tempPath);
  }
}

async function withBackupLock<T>(task: () => Promise<T>): Promise<T> {
  const previous = backupLockChain;
  let releaseLock!: () => void;
  backupLockChain = new Promise<void>((resolve) => {
    releaseLock = resolve;
  });

  await previous;
  backupInProgress = true;
  beginDatabaseOperation();
  try {
    return await task();
  } finally {
    endDatabaseOperation();
    backupInProgress = false;
    releaseLock();
  }
}

export async function createDatabaseBackup(options?: {
  kind?: 'auto' | 'manual';
}): Promise<CreatedBackupResult> {
  if (isDatabaseRestoreInProgress()) {
    throw new Error('Cannot create a backup while a database restore is in progress.');
  }

  const kind = options?.kind ?? 'auto';
  return withBackupLock(async () => {
    if (isDatabaseRestoreInProgress()) {
      throw new Error('Cannot create a backup while a database restore is in progress.');
    }

    const { backupDir, tempDir } = ensureBackupDirectories();
    const now = new Date();
    const stamp = formatBackupTimestamp(now);
    const prefix = kind === 'auto' ? 'tapnex-auto' : 'tapnex-manual';
    const filename = `${prefix}-${stamp}.db`;
    const finalPath = path.join(backupDir, filename);
    const tempPath = path.join(tempDir, `${prefix}-${stamp}-${crypto.randomBytes(6).toString('hex')}.db`);

    await createVerifiedBackupAtTempPath(tempPath);
    fs.renameSync(tempPath, finalPath);
    removeSqliteSidecars(finalPath);

    const stats = fs.statSync(finalPath);
    return {
      filename,
      filePath: finalPath,
      sizeBytes: stats.size,
      createdAt: now.toISOString(),
      integrityOk: true,
      kind,
    };
  });
}

export async function createVerifiedDownloadBackup(): Promise<{
  filePath: string;
  downloadFilename: string;
  sizeBytes: number;
  cleanup: () => void;
}> {
  if (isDatabaseRestoreInProgress()) {
    throw new Error('Cannot generate a database backup while a restore is in progress.');
  }

  return withBackupLock(async () => {
    if (isDatabaseRestoreInProgress()) {
      throw new Error('Cannot generate a database backup while a restore is in progress.');
    }

    const { tempDir } = ensureBackupDirectories();
    const now = new Date();
    const stamp = formatBackupTimestamp(now);
    const downloadFilename = `tapnex-backup-${stamp}.db`;
    const tempPath = path.join(
      tempDir,
      `download-${stamp}-${crypto.randomBytes(6).toString('hex')}.db`
    );

    await createVerifiedBackupAtTempPath(tempPath);
    const stats = fs.statSync(tempPath);

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      safeUnlink(tempPath);
      removeSqliteSidecars(tempPath);
    };

    return {
      filePath: tempPath,
      downloadFilename,
      sizeBytes: stats.size,
      cleanup,
    };
  });
}

export function listAvailableBackups(): BackupRecord[] {
  const backupDir = resolveBackupDir();
  if (!fs.existsSync(backupDir)) {
    return [];
  }

  const entries = fs.readdirSync(backupDir, { withFileTypes: true });
  const records: BackupRecord[] = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (!SAFE_BACKUP_FILENAME_RE.test(entry.name)) continue;

    const fullPath = path.resolve(backupDir, entry.name);
    if (!fullPath.startsWith(backupDir + path.sep) || fullPath === path.resolve(DB_PATH)) {
      continue;
    }

    let stats: fs.Stats;
    try {
      stats = fs.lstatSync(fullPath);
    } catch {
      continue;
    }
    if (stats.isSymbolicLink() || !stats.isFile()) continue;

    records.push({
      filename: entry.name,
      sizeBytes: stats.size,
      createdAt: stats.mtime.toISOString(),
      kind: classifyBackupKind(entry.name),
    });
  }

  records.sort((a, b) => {
    if (b.filename !== a.filename) {
      return b.filename.localeCompare(a.filename);
    }
    return b.createdAt.localeCompare(a.createdAt);
  });

  return records;
}

/**
 * Safely prunes old automatic backups beyond retentionCount.
 * Never deletes the live database, never deletes pre-restore/legacy backups,
 * and never deletes an old valid backup unless at least retentionCount (and >= 1)
 * newer integrity-verified valid backups already exist.
 */
export function applyBackupRetention(retentionOverride?: number): RetentionResult {
  const effectiveRetention = Math.max(
    1,
    Math.floor(
      retentionOverride !== undefined && Number.isFinite(retentionOverride)
        ? retentionOverride
        : getBackupRetentionCount()
    )
  );

  const backupDir = resolveBackupDir();
  const normalizedDbPath = path.resolve(DB_PATH);
  if (!fs.existsSync(backupDir)) {
    return { retentionCount: effectiveRetention, kept: [], deleted: [], skippedInvalid: [] };
  }

  const autoBackups = listAvailableBackups().filter((item) => item.kind === 'auto');
  const kept: string[] = [];
  const deleted: string[] = [];
  const skippedInvalid: string[] = [];

  for (const item of autoBackups) {
    const candidatePath = path.resolve(backupDir, item.filename);
    if (!candidatePath.startsWith(backupDir + path.sep) || candidatePath === normalizedDbPath) {
      continue;
    }

    if (kept.length < effectiveRetention) {
      const check = validateBackupFile(candidatePath);
      if (check.valid) {
        kept.push(item.filename);
      } else {
        // Do not count corrupt files toward valid retention quota so older valid backups stay protected
        skippedInvalid.push(item.filename);
      }
      continue;
    }

    // Only safe to delete when we already have at least `effectiveRetention` (>= 1) newer valid backups
    if (kept.length >= effectiveRetention && kept.length >= 1) {
      safeUnlink(candidatePath);
      removeSqliteSidecars(candidatePath);
      deleted.push(item.filename);
    }
  }

  return {
    retentionCount: effectiveRetention,
    kept,
    deleted,
    skippedInvalid,
  };
}

export async function runAutomaticBackupIfDue(): Promise<{
  created: boolean;
  backup?: CreatedBackupResult;
  retention?: RetentionResult;
}> {
  if (isDatabaseRestoreInProgress()) {
    return { created: false };
  }

  const intervalMs = getBackupIntervalHours() * 60 * 60 * 1000;
  const backupDir = resolveBackupDir();
  const autoBackups = listAvailableBackups().filter((b) => b.kind === 'auto');

  const nowMs = Date.now();
  for (const candidate of autoBackups) {
    const candidatePath = path.resolve(backupDir, candidate.filename);
    let mtimeMs = 0;
    try {
      mtimeMs = fs.statSync(candidatePath).mtimeMs;
    } catch {
      continue;
    }
    if (nowMs - mtimeMs < intervalMs) {
      const check = validateBackupFile(candidatePath);
      if (check.valid) {
        const retention = applyBackupRetention();
        return { created: false, retention };
      }
    }
  }

  const backup = await createDatabaseBackup({ kind: 'auto' });
  const retention = applyBackupRetention();
  return { created: true, backup, retention };
}

export function startAutomaticBackups(): void {
  // Validate BACKUP_DIR confinement early on startup
  ensureBackupDirectories();

  if (!isAutoBackupEnabled()) {
    return;
  }

  stopAutomaticBackups();

  const runSafely = () => {
    void runAutomaticBackupIfDue()
      .then((res) => {
        if (res.created && res.backup) {
          console.log(`TAPNEXX automatic backup created: ${res.backup.filename}`);
        }
      })
      .catch((err) => {
        console.error(
          'TAPNEXX automatic backup error:',
          err instanceof Error ? err.message : String(err)
        );
      });
  };

  startupBackupTimer = setTimeout(() => {
    startupBackupTimer = null;
    runSafely();
  }, 1500);
  startupBackupTimer.unref();

  const pollIntervalMs = Math.min(getBackupIntervalHours() * 60 * 60 * 1000, 60 * 60 * 1000);
  periodicBackupTimer = setInterval(runSafely, pollIntervalMs);
  periodicBackupTimer.unref();
}

export function stopAutomaticBackups(): void {
  if (startupBackupTimer) {
    clearTimeout(startupBackupTimer);
    startupBackupTimer = null;
  }
  if (periodicBackupTimer) {
    clearInterval(periodicBackupTimer);
    periodicBackupTimer = null;
  }
}

export function resolveSafeBackupPath(
  backupFilename: string
): { ok: true; filePath: string; filename: string } | { ok: false; status: number; error: string } {
  const trimmed = typeof backupFilename === 'string' ? backupFilename.trim() : '';
  if (
    !trimmed ||
    trimmed.includes('..') ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    path.basename(trimmed) !== trimmed ||
    !SAFE_BACKUP_FILENAME_RE.test(trimmed)
  ) {
    return {
      ok: false,
      status: 400,
      error: 'Invalid backup filename. Select a valid .db backup from the server backup directory.',
    };
  }

  const backupDir = resolveBackupDir();
  const resolvedPath = path.resolve(backupDir, trimmed);

  if (!resolvedPath.startsWith(backupDir + path.sep) || resolvedPath === path.resolve(DB_PATH)) {
    return {
      ok: false,
      status: 400,
      error: 'Backup path is outside the allowed backup directory.',
    };
  }

  let stats: fs.Stats;
  try {
    stats = fs.lstatSync(resolvedPath);
  } catch {
    return {
      ok: false,
      status: 404,
      error: 'Selected backup file was not found.',
    };
  }

  if (stats.isSymbolicLink() || !stats.isFile()) {
    return {
      ok: false,
      status: 400,
      error: 'Selected backup path is not a regular file.',
    };
  }

  return { ok: true, filePath: resolvedPath, filename: trimmed };
}

/**
 * Safely restores the live SQLite database from a validated backup inside BACKUP_DIR.
 * 1. Rejects if any other database operation or backup/restore is currently active.
 * 2. Validates backup file integrity and required TAPNEXX tables before touching live DB.
 * 3. Creates and verifies a separate pre-restore backup of the current live DB.
 * 4. Stages, closes live DB cleanly, swaps atomically, reopens, and verifies live integrity.
 * 5. On any error, rolls back to the original database and returns a clear error.
 */
export async function restoreDatabaseFromBackup(
  backupFilename: string
): Promise<RestoreResult | RestoreErrorResult> {
  const resolved = resolveSafeBackupPath(backupFilename);
  if (!resolved.ok) {
    return resolved;
  }

  if (isDatabaseRestoreInProgress()) {
    return {
      ok: false,
      status: 409,
      error: 'A database restore is already in progress.',
    };
  }

  if (backupInProgress || getActiveDatabaseOperationCount() > 0) {
    return {
      ok: false,
      status: 409,
      error:
        'Cannot restore database while other database operations are active. Please wait a moment and try again.',
    };
  }

  // Acquire exclusive maintenance lock synchronously before any await
  setDatabaseRestoreInProgress(true);

  const stagingPath = `${DB_PATH}.restore-staging-${crypto.randomBytes(6).toString('hex')}`;
  const rollbackOriginalPath = `${DB_PATH}.rollback-${crypto.randomBytes(6).toString('hex')}`;
  let preRestoreBackupPath = '';
  let preRestoreFilename = '';

  try {
    // 1. Validate the selected backup file thoroughly before touching live DB
    const validation = validateBackupFile(resolved.filePath);
    if (!validation.valid) {
      return {
        ok: false,
        status: 400,
        error: validation.error,
      };
    }

    // 2. Create a separate verified pre-restore backup of the current live database
    const { backupDir, tempDir } = ensureBackupDirectories();
    const stamp = formatBackupTimestamp(new Date());
    preRestoreFilename = `tapnex-pre-restore-${stamp}.db`;
    preRestoreBackupPath = path.join(backupDir, preRestoreFilename);
    const preRestoreTempPath = path.join(
      tempDir,
      `pre-restore-${stamp}-${crypto.randomBytes(6).toString('hex')}.db`
    );

    try {
      await createVerifiedBackupAtTempPath(preRestoreTempPath);
      fs.renameSync(preRestoreTempPath, preRestoreBackupPath);
      removeSqliteSidecars(preRestoreBackupPath);
    } catch (err) {
      safeUnlink(preRestoreTempPath);
      removeSqliteSidecars(preRestoreTempPath);
      return {
        ok: false,
        status: 500,
        error: `Restore aborted because a safety backup of the current database could not be created: ${
          err instanceof Error ? err.message : 'unknown error'
        }`,
      };
    }

    // 3. Prepare and verify a clean standalone staging file in DATA_DIR (same filesystem for atomic rename)
    let stageDb: Database.Database | null = null;
    try {
      fs.copyFileSync(resolved.filePath, stagingPath);
      stageDb = new Database(stagingPath);
      stageDb.pragma('journal_mode = DELETE');
      const stageCheck = verifyOpenedSqliteSchemaAndIntegrity(stageDb);
      if (!stageCheck.valid) {
        throw new Error(stageCheck.error);
      }
    } catch (err) {
      if (stageDb) {
        try {
          stageDb.close();
        } catch {
          // Ignore close error
        }
        stageDb = null;
      }
      safeUnlink(stagingPath);
      removeSqliteSidecars(stagingPath);
      return {
        ok: false,
        status: 400,
        error: `Restore aborted before modifying the live database: ${
          err instanceof Error ? err.message : 'staging validation failed'
        }`,
      };
    } finally {
      if (stageDb) {
        try {
          stageDb.close();
        } catch {
          // Ignore close error
        }
      }
      removeSqliteSidecars(stagingPath);
    }

    // 4. Perform controlled swap with guaranteed rollback on any failure
    let movedOriginalAside = false;
    try {
      closeDatabaseForMaintenance();

      if (fs.existsSync(DB_PATH)) {
        fs.renameSync(DB_PATH, rollbackOriginalPath);
        movedOriginalAside = true;
      }

      // Remove old WAL/SHM sidecars so SQLite never replays old WAL frames onto the restored DB
      removeSqliteSidecars(DB_PATH);

      fs.renameSync(stagingPath, DB_PATH);
      reopenDatabase();

      // Temporarily verify live DB readiness and integrity while still holding restore lock
      const integrityOk = runDatabaseIntegrityCheck();
      if (!integrityOk) {
        throw new Error('Restored database failed live integrity verification.');
      }

      // Verify required tables on the newly reopened live database
      setDatabaseRestoreInProgress(false);
      const ready = checkDatabaseReadiness();
      if (!ready.ok) {
        setDatabaseRestoreInProgress(true);
        throw new Error('Restored database failed table readiness verification.');
      }

      // Success: remove temporary rollback copy while retaining pre-restore backup in BACKUP_DIR
      if (movedOriginalAside) {
        safeUnlink(rollbackOriginalPath);
      }

      return {
        ok: true,
        restoredFrom: resolved.filename,
        preRestoreBackup: preRestoreFilename,
      };
    } catch (swapErr) {
      // Rollback: preserve original database and reopen cleanly
      setDatabaseRestoreInProgress(true);
      try {
        closeDatabaseForMaintenance();
      } catch {
        // Ignore close error during rollback
      }

      try {
        safeUnlink(DB_PATH);
        removeSqliteSidecars(DB_PATH);
        if (movedOriginalAside && fs.existsSync(rollbackOriginalPath)) {
          fs.renameSync(rollbackOriginalPath, DB_PATH);
        } else if (preRestoreBackupPath && fs.existsSync(preRestoreBackupPath)) {
          fs.copyFileSync(preRestoreBackupPath, DB_PATH);
        }
        reopenDatabase();
      } catch (rollbackErr) {
        console.error(
          'Critical error while rolling back failed database restore:',
          rollbackErr instanceof Error ? rollbackErr.message : String(rollbackErr)
        );
      }

      safeUnlink(stagingPath);
      removeSqliteSidecars(stagingPath);

      return {
        ok: false,
        status: 500,
        error: `Database restore failed (${
          swapErr instanceof Error ? swapErr.message : 'unexpected error'
        }). The current database has been preserved.`,
      };
    }
  } finally {
    safeUnlink(stagingPath);
    removeSqliteSidecars(stagingPath);
    setDatabaseRestoreInProgress(false);
  }
}
