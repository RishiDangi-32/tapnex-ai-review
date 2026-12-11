import type {
  AdminOverviewData,
  BusinessCategory,
  BusinessRecord,
  DailyStatPoint,
  PlatformSettings,
  PublicBusinessData,
  ReviewWritingStyle,
  SupportedLanguage,
} from '../../shared/constants';
import type { ConnectLinksConfig } from '../../shared/connectLinks';

const ADMIN_TOKEN_STORAGE_KEY = 'tapnexx_admin_token';

function readStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    return stored && stored.trim() ? stored.trim() : null;
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token && token.trim()) {
      window.sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token.trim());
    } else {
      window.sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or restricted-iframe errors; inMemoryToken remains active
  }
}

let inMemoryToken: string | null = readStoredToken();
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  const normalized = token && token.trim() ? token.trim() : null;
  inMemoryToken = normalized;
  writeStoredToken(normalized);
}

export function getAuthToken(): string | null {
  if (inMemoryToken) return inMemoryToken;
  const restored = readStoredToken();
  if (restored) {
    inMemoryToken = restored;
  }
  return inMemoryToken;
}

export function setOnUnauthorized(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export const DEFAULT_API_TIMEOUT_MS = 15_000;
export const AI_GENERATION_TIMEOUT_MS = 35_000;
export const BACKUP_DOWNLOAD_TIMEOUT_MS = 60_000;

function createTimeoutController(
  timeoutMs: number,
  externalSignal?: AbortSignal | null
): {
  signal?: AbortSignal;
  didTimeout: () => boolean;
  cleanup: () => void;
} {
  if (typeof AbortController === 'undefined') {
    return {
      signal: externalSignal ?? undefined,
      didTimeout: () => false,
      cleanup: () => {},
    };
  }

  const controller = new AbortController();
  let timedOut = false;

  const timerId = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      globalThis.clearTimeout(timerId);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { auth?: boolean; timeoutMs?: number; timeoutMessage?: string } = {}
): Promise<T> {
  const {
    auth = false,
    timeoutMs = DEFAULT_API_TIMEOUT_MS,
    timeoutMessage,
    headers: customHeaders,
    signal: externalSignal,
    ...rest
  } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(customHeaders as Record<string, string> | undefined),
  };

  const activeToken = auth ? getAuthToken() : null;
  if (auth && activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }

  const timeoutCtrl = createTimeoutController(timeoutMs, externalSignal);

  let response: Response;
  try {
    response = await fetch(path, {
      ...rest,
      headers,
      signal: timeoutCtrl.signal,
    });
  } catch (err) {
    if (timeoutCtrl.didTimeout()) {
      throw new ApiError(
        timeoutMessage ||
          'The request timed out. Please check your connection and try again.',
        408
      );
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('The request was cancelled.', 499);
    }
    throw new ApiError(
      'Unable to connect right now. Please check your internet connection and try again.',
      0
    );
  } finally {
    timeoutCtrl.cleanup();
  }

  const text = await response.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = { error: text };
    }
  }

  if (!response.ok) {
    if (response.status === 401 && auth) {
      setAuthToken(null);
      if (unauthorizedHandler) {
        unauthorizedHandler();
      }
    }
    const message =
      typeof parsed.error === 'string' && parsed.error
        ? parsed.error
        : `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status);
  }

  return parsed as T;
}

export interface AuthStatusResponse {
  initialized: boolean;
  envManaged: boolean;
  setupEnabled?: boolean;
  setupTokenRequired?: boolean;
  authenticated: boolean;
  admin: { email: string; role: string } | null;
}

const PREFETCH_TTL_MS = 3_000;
const publicBusinessPrefetchCache = new Map<
  string,
  { promise: Promise<{ business: PublicBusinessData }>; createdAt: number }
>();

function fetchPublicBusinessNetwork(
  slug: string,
  preview = false
): Promise<{ business: PublicBusinessData }> {
  const qs = preview ? '?preview=1' : '';
  return requestJson(`/api/public/business/${encodeURIComponent(slug)}${qs}`, {
    timeoutMs: DEFAULT_API_TIMEOUT_MS,
    timeoutMessage:
      'This page is taking longer than expected to load. Please check your connection and tap Try Again.',
  });
}

export function prefetchPublicBusiness(
  slug: string,
  preview = false
): Promise<{ business: PublicBusinessData }> {
  const normalized = slug.trim().toLowerCase();
  const key = `${normalized}:${preview ? '1' : '0'}`;
  const now = Date.now();
  const cached = publicBusinessPrefetchCache.get(key);
  if (cached && now - cached.createdAt < PREFETCH_TTL_MS) {
    return cached.promise;
  }

  const promise = fetchPublicBusinessNetwork(normalized, preview).catch((err) => {
    publicBusinessPrefetchCache.delete(key);
    throw err;
  });

  publicBusinessPrefetchCache.set(key, { promise, createdAt: now });
  return promise;
}

export const api = {
  // Auth
  async getAuthStatus(): Promise<AuthStatusResponse> {
    const status = await requestJson<AuthStatusResponse>('/api/auth/status', { auth: true });
    if (!status.authenticated && getAuthToken()) {
      setAuthToken(null);
    }
    return status;
  },

  setupAdmin(
    email: string,
    password: string,
    setupToken?: string
  ): Promise<{ token: string; admin: { email: string; role: string } }> {
    const payload: { email: string; password: string; setupToken?: string } = {
      email,
      password,
    };
    if (setupToken && setupToken.trim()) {
      payload.setupToken = setupToken.trim();
    }
    return requestJson('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  loginAdmin(email: string, password: string): Promise<{ token: string; admin: { email: string; role: string } }> {
    return requestJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean }> {
    return requestJson('/api/auth/change-password', {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  // Admin Dashboard
  getOverview(): Promise<AdminOverviewData> {
    return requestJson('/api/admin/overview', { auth: true });
  },

  listBusinesses(params?: {
    search?: string;
    category?: string;
    status?: 'all' | 'active' | 'inactive';
    summary?: boolean;
  }): Promise<{ businesses: BusinessRecord[] }> {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.category && params.category !== 'All') query.set('category', params.category);
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.summary) query.set('summary', '1');
    const qs = query.toString();
    return requestJson(`/api/admin/businesses${qs ? `?${qs}` : ''}`, { auth: true });
  },

  getBusinessDetail(id: string): Promise<{ business: BusinessRecord; dailyStats: DailyStatPoint[] }> {
    return requestJson(`/api/admin/businesses/${encodeURIComponent(id)}`, { auth: true });
  },

  createBusiness(payload: {
    name: string;
    category: BusinessCategory;
    description: string;
    googleReviewUrl: string;
    profilePhotoUrl?: string;
    headerPhotoUrl?: string;
    customKeywords: string[];
    disabledKeywords?: string[];
    connectLinks?: ConnectLinksConfig;
    active: boolean;
  }): Promise<{ business: BusinessRecord }> {
    return requestJson('/api/admin/businesses', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(payload),
    });
  },

  updateBusiness(
    id: string,
    payload: Partial<{
      name: string;
      category: BusinessCategory;
      description: string;
      googleReviewUrl: string;
      profilePhotoUrl: string;
      headerPhotoUrl: string;
      customKeywords: string[];
      disabledKeywords: string[];
      connectLinks: ConnectLinksConfig;
      active: boolean;
    }>
  ): Promise<{ business: BusinessRecord }> {
    return requestJson(`/api/admin/businesses/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify(payload),
    });
  },

  deleteBusiness(id: string, confirmSlug: string): Promise<{ success: boolean }> {
    const normalizedSlug = confirmSlug.trim().toLowerCase();
    return requestJson(`/api/admin/businesses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      auth: true,
      headers: {
        'X-Confirm-Business-Slug': normalizedSlug,
      },
      body: JSON.stringify({ confirmSlug: normalizedSlug }),
    });
  },

  getSettings(): Promise<{ settings: PlatformSettings }> {
    return requestJson('/api/admin/settings', { auth: true });
  },

  updateSettings(payload: {
    brandName?: string;
    tagline?: string;
    publicAppUrl?: string;
  }): Promise<{ success: boolean; brandName: string; tagline: string; publicAppUrl: string }> {
    return requestJson('/api/admin/settings', {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify(payload),
    });
  },

  async downloadDatabaseBackup(): Promise<{ blob: Blob; filename: string }> {
    const activeToken = getAuthToken();
    const headers: Record<string, string> = {};
    if (activeToken) {
      headers.Authorization = `Bearer ${activeToken}`;
    }

    const timeoutCtrl = createTimeoutController(BACKUP_DOWNLOAD_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch('/api/admin/database/backup/download', {
        method: 'GET',
        headers,
        signal: timeoutCtrl.signal,
      });
    } catch (err) {
      if (timeoutCtrl.didTimeout()) {
        throw new ApiError('Backup download timed out. Please try again.', 408);
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new ApiError('Backup download was cancelled.', 499);
      }
      throw new ApiError('Unable to reach the server to download the backup.', 0);
    } finally {
      timeoutCtrl.cleanup();
    }

    if (!response.ok) {
      if (response.status === 401) {
        setAuthToken(null);
        if (unauthorizedHandler) {
          unauthorizedHandler();
        }
      }
      let message = `Backup download failed with status ${response.status}`;
      try {
        const parsed = (await response.json()) as { error?: string };
        if (typeof parsed.error === 'string' && parsed.error) {
          message = parsed.error;
        }
      } catch {
        // Fallback to status error message
      }
      throw new ApiError(message, response.status);
    }

    const disposition = response.headers.get('content-disposition') || '';
    const match = /filename="([^"]+)"/i.exec(disposition);
    const rawFilename = match?.[1]?.trim() || '';
    const safeFilename = /^[a-zA-Z0-9._-]+\.(json|db)$/.test(rawFilename)
      ? rawFilename
      : `tapnexx-redacted-export-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;

    const blob = await response.blob();
    return { blob, filename: safeFilename };
  },

  // Public Customer API
  getPublicBusiness(
    slug: string,
    preview = false,
    forceRefresh = false
  ): Promise<{ business: PublicBusinessData }> {
    const normalized = slug.trim().toLowerCase();
    const key = `${normalized}:${preview ? '1' : '0'}`;
    if (forceRefresh) {
      publicBusinessPrefetchCache.delete(key);
      return fetchPublicBusinessNetwork(normalized, preview);
    }
    const cached = publicBusinessPrefetchCache.get(key);
    if (cached && Date.now() - cached.createdAt < PREFETCH_TTL_MS) {
      publicBusinessPrefetchCache.delete(key);
      return cached.promise;
    }
    return fetchPublicBusinessNetwork(normalized, preview);
  },

  generateReview(payload: {
    slug: string;
    experience: string;
    selectedKeywords: string[];
    style?: ReviewWritingStyle;
    language?: SupportedLanguage;
    regenerate?: boolean;
    previousDraft?: string;
  }): Promise<{ review: string; style?: ReviewWritingStyle; language?: SupportedLanguage }> {
    return requestJson('/api/public/generate-review', {
      method: 'POST',
      body: JSON.stringify(payload),
      timeoutMs: AI_GENERATION_TIMEOUT_MS,
      timeoutMessage:
        'AI review generation timed out. Please try again, or use your own words directly.',
    });
  },
};

export function copyTextSynchronously(text: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus({ preventScroll: true });
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export async function copyTextReliably(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy execCommand copy fallback
    }
  }

  return copyTextSynchronously(text);
}
