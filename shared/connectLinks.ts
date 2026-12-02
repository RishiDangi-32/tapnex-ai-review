export const STANDARD_CONNECT_KEYS = [
  'whatsapp',
  'instagram',
  'facebook',
  'youtube',
  'phone',
  'website',
  'googleMaps',
  'email',
] as const;

export type StandardConnectKey = (typeof STANDARD_CONNECT_KEYS)[number];

export const CUSTOM_LINK_ICONS = [
  'link',
  'menu',
  'calendar',
  'shopping',
  'catalog',
  'payment',
  'location',
  'message',
] as const;

export type CustomLinkIconId = (typeof CUSTOM_LINK_ICONS)[number];

export const MAX_CUSTOM_CONNECT_LINKS = 8;

export interface StandardConnectLink {
  enabled: boolean;
  value: string;
}

export interface CustomConnectLink {
  id: string;
  title: string;
  url: string;
  enabled: boolean;
  icon: CustomLinkIconId;
}

export interface ConnectLinksConfig {
  whatsapp: StandardConnectLink;
  instagram: StandardConnectLink;
  facebook: StandardConnectLink;
  youtube: StandardConnectLink;
  phone: StandardConnectLink;
  website: StandardConnectLink;
  googleMaps: StandardConnectLink;
  email: StandardConnectLink;
  customLinks: CustomConnectLink[];
}

export interface StandardConnectMeta {
  key: StandardConnectKey;
  label: string;
  labelHi: string;
  placeholder: string;
  hint: string;
}

export const STANDARD_CONNECT_META: ReadonlyArray<StandardConnectMeta> = [
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    labelHi: 'व्हाट्सएप',
    placeholder: '+91 98765 43210 or https://wa.me/919876543210',
    hint: 'Enter phone number with country code or a valid wa.me / whatsapp.com link.',
  },
  {
    key: 'instagram',
    label: 'Instagram',
    labelHi: 'इंस्टाग्राम',
    placeholder: '@yourbusiness or https://instagram.com/yourbusiness',
    hint: 'Enter an Instagram username or profile URL.',
  },
  {
    key: 'facebook',
    label: 'Facebook',
    labelHi: 'फेसबुक',
    placeholder: 'https://facebook.com/yourbusiness',
    hint: 'Enter your Facebook page URL.',
  },
  {
    key: 'youtube',
    label: 'YouTube',
    labelHi: 'यूट्यूब',
    placeholder: 'https://youtube.com/@yourchannel',
    hint: 'Enter your YouTube channel or video URL.',
  },
  {
    key: 'phone',
    label: 'Phone Number',
    labelHi: 'फ़ोन नंबर',
    placeholder: '+91 98765 43210',
    hint: 'Opens the customer’s phone dialer (tel: link).',
  },
  {
    key: 'website',
    label: 'Website',
    labelHi: 'वेबसाइट',
    placeholder: 'https://yourbusiness.com',
    hint: 'Enter your official website address (HTTPS preferred).',
  },
  {
    key: 'googleMaps',
    label: 'Google Maps',
    labelHi: 'गूगल मैप्स',
    placeholder: 'https://maps.app.goo.gl/... or https://maps.google.com/...',
    hint: 'Opens your business location directly in Google Maps.',
  },
  {
    key: 'email',
    label: 'Email',
    labelHi: 'ईमेल',
    placeholder: 'contact@yourbusiness.com',
    hint: 'Opens the customer’s email app (mailto: link).',
  },
];

export function createDefaultConnectLinks(): ConnectLinksConfig {
  return {
    whatsapp: { enabled: false, value: '' },
    instagram: { enabled: false, value: '' },
    facebook: { enabled: false, value: '' },
    youtube: { enabled: false, value: '' },
    phone: { enabled: false, value: '' },
    website: { enabled: false, value: '' },
    googleMaps: { enabled: false, value: '' },
    email: { enabled: false, value: '' },
    customLinks: [],
  };
}

const UNSAFE_SCHEME_REGEX =
  /^\s*(javascript|data|vbscript|file|blob|about|chrome|filesystem):/i;

function stripControlChars(input: string): string {
  // Remove ASCII control chars / zero-width chars that can obscure schemes
  return input.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

function hasUnsafeScheme(raw: string): boolean {
  const compact = raw.replace(/\s+/g, '');
  return UNSAFE_SCHEME_REGEX.test(raw) || UNSAFE_SCHEME_REGEX.test(compact);
}

function parseSafeHttpUrl(raw: string, allowAutoHttps = true): URL | null {
  const cleaned = stripControlChars(raw);
  if (!cleaned || cleaned.length > 1000) return null;
  if (hasUnsafeScheme(cleaned)) return null;

  let candidate = cleaned;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
    if (!allowAutoHttps) return null;
    if (candidate.startsWith('//')) return null;
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || !host.includes('.') || host.startsWith('.') || host.endsWith('.')) {
    return null;
  }

  return parsed;
}

const ALLOWED_MAPS_HOSTS = new Set([
  'maps.google.com',
  'maps.app.goo.gl',
  'goo.gl',
  'g.page',
  'www.g.page',
  'google.com',
  'www.google.com',
]);

const ALLOWED_WHATSAPP_HOSTS = new Set([
  'wa.me',
  'www.wa.me',
  'api.whatsapp.com',
  'web.whatsapp.com',
  'chat.whatsapp.com',
  'whatsapp.com',
  'www.whatsapp.com',
]);

const ALLOWED_INSTAGRAM_HOSTS = new Set([
  'instagram.com',
  'www.instagram.com',
  'm.instagram.com',
  'instagr.am',
]);

const ALLOWED_FACEBOOK_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'fb.com',
  'www.fb.com',
  'fb.me',
]);

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

export function validateStandardConnectValue(
  key: StandardConnectKey,
  rawValue: string
): { valid: boolean; normalized: string; href: string; error?: string } {
  const cleaned = stripControlChars(rawValue);
  if (!cleaned) {
    return { valid: true, normalized: '', href: '' };
  }

  if (hasUnsafeScheme(cleaned)) {
    return {
      valid: false,
      normalized: '',
      href: '',
      error: 'Unsafe URL scheme is not allowed.',
    };
  }

  if (key === 'phone') {
    const withoutTel = cleaned.replace(/^tel:/i, '').trim();
    if (/[a-zA-Z]/.test(withoutTel) || /[:]/.test(withoutTel)) {
      return {
        valid: false,
        normalized: '',
        href: '',
        error: 'Enter a valid phone number (digits, spaces, +, -, or parentheses only).',
      };
    }
    const hasPlus = withoutTel.startsWith('+');
    const digits = withoutTel.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) {
      return {
        valid: false,
        normalized: '',
        href: '',
        error: 'Phone number must contain between 7 and 15 digits.',
      };
    }
    const normalized = hasPlus ? `+${digits}` : digits;
    return { valid: true, normalized, href: `tel:${normalized}` };
  }

  if (key === 'whatsapp') {
    // Allow either a phone number OR a valid WhatsApp HTTPS URL
    const looksLikeUrl =
      /^https?:\/\//i.test(cleaned) ||
      /^(www\.)?(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com)\//i.test(cleaned);

    if (looksLikeUrl) {
      const parsed = parseSafeHttpUrl(cleaned, true);
      if (!parsed || !ALLOWED_WHATSAPP_HOSTS.has(parsed.hostname.toLowerCase())) {
        return {
          valid: false,
          normalized: '',
          href: '',
          error: 'Enter a valid phone number or WhatsApp link (https://wa.me/... or https://api.whatsapp.com/...).',
        };
      }
      if (parsed.protocol !== 'https:') {
        parsed.protocol = 'https:';
      }
      const urlStr = parsed.toString();
      return { valid: true, normalized: urlStr, href: urlStr };
    }

    if (/[a-zA-Z]/.test(cleaned) || /[:]/.test(cleaned)) {
      return {
        valid: false,
        normalized: '',
        href: '',
        error: 'Enter a valid WhatsApp phone number (with country code) or https://wa.me/ link.',
      };
    }

    const digits = cleaned.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) {
      return {
        valid: false,
        normalized: '',
        href: '',
        error: 'WhatsApp phone number must contain between 7 and 15 digits (include country code).',
      };
    }
    const normalized = cleaned.startsWith('+') ? `+${digits}` : digits;
    return { valid: true, normalized, href: `https://wa.me/${digits}` };
  }

  if (key === 'email') {
    const withoutMailto = cleaned.replace(/^mailto:/i, '').trim().toLowerCase();
    const emailOk =
      withoutMailto.length <= 254 &&
      /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[^\s@<>()[\]\\,;:"']{2,}$/.test(withoutMailto);
    if (!emailOk) {
      return {
        valid: false,
        normalized: '',
        href: '',
        error: 'Enter a valid email address (for example, hello@yourbusiness.com).',
      };
    }
    return { valid: true, normalized: withoutMailto, href: `mailto:${withoutMailto}` };
  }

  if (key === 'instagram') {
    const handleCandidate = cleaned.startsWith('@') ? cleaned.slice(1) : cleaned;
    if (/^[a-zA-Z0-9._]{1,30}$/.test(handleCandidate) && !cleaned.includes('/')) {
      const url = `https://www.instagram.com/${handleCandidate}/`;
      return { valid: true, normalized: url, href: url };
    }
    const parsed = parseSafeHttpUrl(cleaned, true);
    if (!parsed || !ALLOWED_INSTAGRAM_HOSTS.has(parsed.hostname.toLowerCase())) {
      return {
        valid: false,
        normalized: '',
        href: '',
        error: 'Enter a valid Instagram username (@handle) or https://instagram.com/... URL.',
      };
    }
    parsed.protocol = 'https:';
    const urlStr = parsed.toString();
    return { valid: true, normalized: urlStr, href: urlStr };
  }

  if (key === 'facebook') {
    const parsed = parseSafeHttpUrl(cleaned, true);
    if (!parsed || !ALLOWED_FACEBOOK_HOSTS.has(parsed.hostname.toLowerCase())) {
      return {
        valid: false,
        normalized: '',
        href: '',
        error: 'Enter a valid Facebook URL (for example, https://facebook.com/yourbusiness).',
      };
    }
    parsed.protocol = 'https:';
    const urlStr = parsed.toString();
    return { valid: true, normalized: urlStr, href: urlStr };
  }

  if (key === 'youtube') {
    if (cleaned.startsWith('@') && /^@[a-zA-Z0-9._-]{2,50}$/.test(cleaned)) {
      const url = `https://www.youtube.com/${cleaned}`;
      return { valid: true, normalized: url, href: url };
    }
    const parsed = parseSafeHttpUrl(cleaned, true);
    if (!parsed || !ALLOWED_YOUTUBE_HOSTS.has(parsed.hostname.toLowerCase())) {
      return {
        valid: false,
        normalized: '',
        href: '',
        error: 'Enter a valid YouTube channel URL (https://youtube.com/@channel) or @handle.',
      };
    }
    parsed.protocol = 'https:';
    const urlStr = parsed.toString();
    return { valid: true, normalized: urlStr, href: urlStr };
  }

  if (key === 'googleMaps') {
    const parsed = parseSafeHttpUrl(cleaned, true);
    if (!parsed) {
      return {
        valid: false,
        normalized: '',
        href: '',
        error: 'Enter a valid Google Maps link (maps.app.goo.gl, maps.google.com, or g.page).',
      };
    }
    const host = parsed.hostname.toLowerCase();
    const isRegionalGoogle = /^((www|maps)\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host);
    if (!ALLOWED_MAPS_HOSTS.has(host) && !isRegionalGoogle) {
      return {
        valid: false,
        normalized: '',
        href: '',
        error: 'URL must be a Google Maps location link (maps.app.goo.gl, maps.google.com, g.page, or google.com/maps).',
      };
    }
    if (
      (host === 'google.com' || host === 'www.google.com' || isRegionalGoogle) &&
      !host.startsWith('maps.') &&
      !parsed.pathname.toLowerCase().startsWith('/maps')
    ) {
      return {
        valid: false,
        normalized: '',
        href: '',
        error: 'Google.com location links must point to /maps.',
      };
    }
    if (host === 'goo.gl' && !parsed.pathname.toLowerCase().startsWith('/maps')) {
      return {
        valid: false,
        normalized: '',
        href: '',
        error: 'Short goo.gl links must point to /maps.',
      };
    }
    parsed.protocol = 'https:';
    const urlStr = parsed.toString();
    return { valid: true, normalized: urlStr, href: urlStr };
  }

  // Website
  const parsed = parseSafeHttpUrl(cleaned, true);
  if (!parsed) {
    return {
      valid: false,
      normalized: '',
      href: '',
      error: 'Enter a valid website URL (for example, https://yourbusiness.com).',
    };
  }
  const urlStr = parsed.toString();
  return { valid: true, normalized: urlStr, href: urlStr };
}

export function validateCustomConnectUrl(rawUrl: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const cleaned = stripControlChars(rawUrl);
  if (!cleaned) {
    return { valid: false, normalized: '', error: 'Destination URL is required.' };
  }
  if (hasUnsafeScheme(cleaned)) {
    return { valid: false, normalized: '', error: 'Unsafe URL scheme is not allowed.' };
  }
  const parsed = parseSafeHttpUrl(cleaned, true);
  if (!parsed) {
    return {
      valid: false,
      normalized: '',
      error: 'Enter a valid HTTP or HTTPS URL (for example, https://yourbusiness.com/menu).',
    };
  }
  return { valid: true, normalized: parsed.toString() };
}

export function isValidCustomIcon(icon: unknown): icon is CustomLinkIconId {
  return typeof icon === 'string' && (CUSTOM_LINK_ICONS as readonly string[]).includes(icon);
}

/**
 * Parses stored JSON safely without throwing — always returns a clean ConnectLinksConfig
 * with all standard options disabled by default when absent.
 */
export function parseStoredConnectLinks(raw: unknown): ConnectLinksConfig {
  const base = createDefaultConnectLinks();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  for (const key of STANDARD_CONNECT_KEYS) {
    const entry = obj[key];
    if (entry && typeof entry === 'object') {
      const rec = entry as Record<string, unknown>;
      const rawVal = typeof rec.value === 'string' ? rec.value : '';
      const check = validateStandardConnectValue(key, rawVal);
      if (check.valid && check.normalized) {
        base[key] = {
          enabled: Boolean(rec.enabled),
          value: check.normalized,
        };
      } else {
        base[key] = { enabled: false, value: '' };
      }
    }
  }

  if (Array.isArray(obj.customLinks)) {
    const seenIds = new Set<string>();
    const parsedCustom: CustomConnectLink[] = [];
    for (const item of obj.customLinks) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const title =
        typeof rec.title === 'string' ? stripControlChars(rec.title).slice(0, 40) : '';
      const urlCheck = validateCustomConnectUrl(typeof rec.url === 'string' ? rec.url : '');
      if (!title || !urlCheck.valid || !urlCheck.normalized) continue;
      const rawId =
        typeof rec.id === 'string' && /^[a-zA-Z0-9_-]{3,40}$/.test(rec.id)
          ? rec.id
          : `cl_${parsedCustom.length + 1}`;
      if (seenIds.has(rawId)) continue;
      seenIds.add(rawId);
      parsedCustom.push({
        id: rawId,
        title,
        url: urlCheck.normalized,
        enabled: Boolean(rec.enabled),
        icon: isValidCustomIcon(rec.icon) ? rec.icon : 'link',
      });
      if (parsedCustom.length >= MAX_CUSTOM_CONNECT_LINKS) break;
    }
    base.customLinks = parsedCustom;
  }

  return base;
}

/**
 * Strict validation for admin create/update API payloads.
 * Rejects unsafe URLs, invalid contact formats, or enabled links missing a valid destination.
 */
export function validateConnectLinksPayload(raw: unknown): {
  valid: boolean;
  config?: ConnectLinksConfig;
  error?: string;
} {
  if (raw === undefined || raw === null) {
    return { valid: true, config: createDefaultConnectLinks() };
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Invalid Connect With Us configuration.' };
  }

  const obj = raw as Record<string, unknown>;
  const config = createDefaultConnectLinks();

  for (const meta of STANDARD_CONNECT_META) {
    const entry = obj[meta.key];
    if (entry === undefined || entry === null) continue;
    if (typeof entry !== 'object' || Array.isArray(entry)) {
      return { valid: false, error: `Invalid configuration for ${meta.label}.` };
    }
    const rec = entry as Record<string, unknown>;
    const enabled = Boolean(rec.enabled);
    const rawVal = typeof rec.value === 'string' ? stripControlChars(rec.value) : '';

    if (enabled && !rawVal) {
      return {
        valid: false,
        error: `Enter a valid ${meta.label} destination before enabling it, or turn off ${meta.label}.`,
      };
    }

    if (rawVal) {
      const check = validateStandardConnectValue(meta.key, rawVal);
      if (!check.valid) {
        return {
          valid: false,
          error: `${meta.label}: ${check.error || 'Invalid link or value.'}`,
        };
      }
      config[meta.key] = { enabled, value: check.normalized };
    } else {
      config[meta.key] = { enabled: false, value: '' };
    }
  }

  if (obj.customLinks !== undefined) {
    if (!Array.isArray(obj.customLinks)) {
      return { valid: false, error: 'Custom links must be a list.' };
    }
    if (obj.customLinks.length > MAX_CUSTOM_CONNECT_LINKS) {
      return {
        valid: false,
        error: `You can configure up to ${MAX_CUSTOM_CONNECT_LINKS} custom links per business.`,
      };
    }

    const seenIds = new Set<string>();
    const customList: CustomConnectLink[] = [];
    for (let i = 0; i < obj.customLinks.length; i++) {
      const item = obj.customLinks[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return { valid: false, error: `Custom link #${i + 1} is invalid.` };
      }
      const rec = item as Record<string, unknown>;
      const title =
        typeof rec.title === 'string' ? stripControlChars(rec.title).replace(/\s+/g, ' ') : '';
      const rawUrl = typeof rec.url === 'string' ? stripControlChars(rec.url) : '';
      const enabled = Boolean(rec.enabled);

      if (!title || title.length > 40) {
        return {
          valid: false,
          error: `Custom link #${i + 1} must have a title between 1 and 40 characters.`,
        };
      }

      const urlCheck = validateCustomConnectUrl(rawUrl);
      if (!urlCheck.valid || !urlCheck.normalized) {
        return {
          valid: false,
          error: `Custom link "${title}": ${urlCheck.error || 'Invalid destination URL.'}`,
        };
      }

      let id =
        typeof rec.id === 'string' && /^[a-zA-Z0-9_-]{3,40}$/.test(rec.id)
          ? rec.id
          : `cl_${Date.now().toString(36)}_${i}`;
      while (seenIds.has(id)) {
        id = `${id}_${i}`;
      }
      seenIds.add(id);

      customList.push({
        id,
        title,
        url: urlCheck.normalized,
        enabled,
        icon: isValidCustomIcon(rec.icon) ? rec.icon : 'link',
      });
    }
    config.customLinks = customList;
  }

  return { valid: true, config };
}

/**
 * Strips disabled and empty links before sending to public /api/public/business/:slug
 * so disabled private contact details (e.g. phone/email) are never exposed publicly.
 */
export function buildPublicConnectLinks(config?: ConnectLinksConfig): ConnectLinksConfig {
  const safe = parseStoredConnectLinks(config);
  const pub = createDefaultConnectLinks();

  for (const key of STANDARD_CONNECT_KEYS) {
    const item = safe[key];
    if (item.enabled && item.value) {
      const check = validateStandardConnectValue(key, item.value);
      if (check.valid && check.href) {
        pub[key] = { enabled: true, value: check.normalized };
      }
    }
  }

  pub.customLinks = safe.customLinks.filter((link) => {
    if (!link.enabled || !link.title.trim()) return false;
    const check = validateCustomConnectUrl(link.url);
    return check.valid && Boolean(check.normalized);
  });

  return pub;
}

export interface ActiveCustomerConnectLink {
  id: string;
  kind: 'standard' | 'custom';
  standardKey?: StandardConnectKey;
  customIcon?: CustomLinkIconId;
  label: string;
  labelHi?: string;
  href: string;
  external: boolean;
}

/**
 * Resolves ONLY enabled AND validly configured links for display on CustomerReviewPage
 * and Admin Live Preview. Returns empty array if nothing is active (so section stays hidden).
 */
export function getActiveCustomerConnectLinks(
  config?: ConnectLinksConfig
): ActiveCustomerConnectLink[] {
  if (!config) return [];
  const active: ActiveCustomerConnectLink[] = [];

  for (const meta of STANDARD_CONNECT_META) {
    const item = config[meta.key];
    if (!item || !item.enabled || !item.value.trim()) continue;
    const check = validateStandardConnectValue(meta.key, item.value);
    if (!check.valid || !check.href) continue;

    active.push({
      id: `std_${meta.key}`,
      kind: 'standard',
      standardKey: meta.key,
      label: meta.label,
      labelHi: meta.labelHi,
      href: check.href,
      external: meta.key !== 'phone' && meta.key !== 'email',
    });
  }

  for (const custom of config.customLinks ?? []) {
    if (!custom.enabled || !custom.title.trim()) continue;
    const check = validateCustomConnectUrl(custom.url);
    if (!check.valid || !check.normalized) continue;

    active.push({
      id: custom.id,
      kind: 'custom',
      customIcon: custom.icon ?? 'link',
      label: custom.title.trim(),
      href: check.normalized,
      external: true,
    });
  }

  return active;
}
