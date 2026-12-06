import type { ConnectLinksConfig } from './connectLinks.ts';

export const BUSINESS_CATEGORIES = [
  'Restaurant',
  'Cafe',
  'Hotel',
  'Salon',
  'Clothing Store',
  'General Store',
  'Grocery Store',
  'Electronics Store',
  'Mobile Shop',
  'Automobile Service',
  'Gym',
  'Clinic',
  'Travel Agency',
  'Educational Institute',
  'Real Estate',
  'Other',
] as const;

export type BusinessCategory = (typeof BUSINESS_CATEGORIES)[number];

export const BUSINESS_CATEGORY_LABELS_HI: Record<BusinessCategory, string> = {
  Restaurant: 'रेस्टोरेंट',
  Cafe: 'कैफ़े',
  Hotel: 'होटल',
  Salon: 'सैलून',
  'Clothing Store': 'कपड़ों की दुकान',
  'General Store': 'जनरल स्टोर',
  'Grocery Store': 'किराना स्टोर',
  'Electronics Store': 'इलेक्ट्रॉनिक्स स्टोर',
  'Mobile Shop': 'मोबाइल शॉप',
  'Automobile Service': 'ऑटोमोबाइल सर्विस',
  Gym: 'जिम',
  Clinic: 'क्लिनिक',
  'Travel Agency': 'ट्रैवल एजेंसी',
  'Educational Institute': 'शैक्षणिक संस्थान',
  'Real Estate': 'रियल एस्टेट',
  Other: 'अन्य व्यवसाय',
};

export function getCategoryDisplayName(
  category: string,
  language: SupportedLanguage = 'en'
): string {
  if (language === 'hi' && category in BUSINESS_CATEGORY_LABELS_HI) {
    return BUSINESS_CATEGORY_LABELS_HI[category as BusinessCategory];
  }
  return category || (language === 'hi' ? 'व्यवसाय' : 'Business');
}

export const MAX_BUSINESS_IMAGE_URL_LENGTH = 280_000;
const SAFE_DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

export function validateBusinessImageUrl(raw: unknown): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  if (raw === undefined || raw === null) {
    return { valid: true, normalized: '' };
  }
  if (typeof raw !== 'string') {
    return { valid: false, normalized: '', error: 'Image must be a valid URL or uploaded image.' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }
  if (trimmed.length > MAX_BUSINESS_IMAGE_URL_LENGTH) {
    return {
      valid: false,
      normalized: '',
      error: 'Uploaded image is too large. Please choose a smaller image.',
    };
  }
  if (SAFE_DATA_IMAGE_RE.test(trimmed)) {
    return { valid: true, normalized: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && trimmed.length <= 1000) {
      return { valid: true, normalized: parsed.toString() };
    }
  } catch {
    // fall through
  }
  return {
    valid: false,
    normalized: '',
    error: 'Image must be an HTTPS URL or an uploaded JPEG/PNG/WebP image.',
  };
}

export const SUPPORTED_LANGUAGES = ['en', 'hi'] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export function isValidLanguage(value: unknown): value is SupportedLanguage {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

export interface BilingualKeyword {
  en: string;
  hi: string;
}

export const GENERAL_BILINGUAL_KEYWORDS: readonly BilingualKeyword[] = [
  { en: 'Service quality', hi: 'सेवा की गुणवत्ता' },
  { en: 'Staff behaviour', hi: 'स्टाफ का व्यवहार' },
  { en: 'Communication', hi: 'बातचीत और जानकारी' },
  { en: 'Cleanliness', hi: 'साफ-सफाई' },
  { en: 'Timeliness', hi: 'समय पर सेवा' },
  { en: 'Pricing', hi: 'कीमत' },
  { en: 'Convenience', hi: 'सुविधा' },
  { en: 'Overall experience', hi: 'कुल अनुभव' },
];

export const CATEGORY_BILINGUAL_KEYWORDS: Record<BusinessCategory, readonly BilingualKeyword[]> = {
  Restaurant: [
    { en: 'Food quality', hi: 'भोजन की गुणवत्ता' },
    { en: 'Taste', hi: 'स्वाद' },
    { en: 'Service', hi: 'सेवा' },
    { en: 'Staff behaviour', hi: 'स्टाफ का व्यवहार' },
    { en: 'Cleanliness', hi: 'साफ-सफाई' },
    { en: 'Waiting time', hi: 'प्रतीक्षा समय' },
    { en: 'Portion size', hi: 'भोजन की मात्रा' },
    { en: 'Pricing', hi: 'कीमत' },
    { en: 'Packaging', hi: 'पैकेजिंग' },
    { en: 'Delivery experience', hi: 'डिलीवरी अनुभव' },
  ],
  Cafe: [
    { en: 'Coffee & drinks', hi: 'कॉफी और पेय' },
    { en: 'Snacks & food', hi: 'स्नैक्स और भोजन' },
    { en: 'Ambience', hi: 'माहौल' },
    { en: 'Seating comfort', hi: 'बैठने की व्यवस्था' },
    { en: 'Staff behaviour', hi: 'स्टाफ का व्यवहार' },
    { en: 'Service speed', hi: 'सेवा की गति' },
    { en: 'Cleanliness', hi: 'साफ-सफाई' },
    { en: 'Pricing', hi: 'कीमत' },
  ],
  Hotel: [
    { en: 'Room quality', hi: 'कमरे की गुणवत्ता' },
    { en: 'Cleanliness', hi: 'साफ-सफाई' },
    { en: 'Hospitality', hi: 'मेहमाननवाजी' },
    { en: 'Check-in experience', hi: 'चेक-इन अनुभव' },
    { en: 'Location', hi: 'लोकेशन' },
    { en: 'Amenities', hi: 'सुविधाएं' },
    { en: 'Staff behaviour', hi: 'स्टाफ का व्यवहार' },
    { en: 'Value for money', hi: 'पैसे की कीमत' },
  ],
  Salon: [
    { en: 'Haircut experience', hi: 'हेयरकट अनुभव' },
    { en: 'Staff behaviour', hi: 'स्टाफ का व्यवहार' },
    { en: 'Professional service', hi: 'प्रोफेशनल सेवा' },
    { en: 'Hygiene', hi: 'स्वच्छता' },
    { en: 'Appointment experience', hi: 'अपॉइंटमेंट अनुभव' },
    { en: 'Service quality', hi: 'सेवा की गुणवत्ता' },
    { en: 'Waiting time', hi: 'प्रतीक्षा समय' },
    { en: 'Pricing', hi: 'कीमत' },
  ],
  'Clothing Store': [
    { en: 'Collection', hi: 'कलेक्शन' },
    { en: 'Product variety', hi: 'उत्पादों की विविधता' },
    { en: 'Fabric quality', hi: 'कपड़े की गुणवत्ता' },
    { en: 'Staff assistance', hi: 'स्टाफ की मदद' },
    { en: 'Pricing', hi: 'कीमत' },
    { en: 'Fitting & trial', hi: 'फिटिंग और ट्रायल' },
    { en: 'Store ambience', hi: 'दुकान का माहौल' },
    { en: 'Billing experience', hi: 'बिलिंग अनुभव' },
  ],
  'General Store': [
    { en: 'Product availability', hi: 'सामान की उपलब्धता' },
    { en: 'Product variety', hi: 'सामान की विविधता' },
    { en: 'Staff behaviour', hi: 'स्टाफ का व्यवहार' },
    { en: 'Pricing', hi: 'कीमत' },
    { en: 'Billing experience', hi: 'बिलिंग अनुभव' },
    { en: 'Shopping convenience', hi: 'खरीदारी की सुविधा' },
    { en: 'Store cleanliness', hi: 'दुकान की साफ-सफाई' },
    { en: 'Daily essentials', hi: 'दैनिक जरूरत का सामान' },
  ],
  'Grocery Store': [
    { en: 'Freshness', hi: 'ताजगी' },
    { en: 'Product availability', hi: 'सामान की उपलब्धता' },
    { en: 'Product variety', hi: 'उत्पादों की विविधता' },
    { en: 'Store cleanliness', hi: 'दुकान की साफ-सफाई' },
    { en: 'Pricing', hi: 'कीमत' },
    { en: 'Billing speed', hi: 'बिलिंग की गति' },
    { en: 'Staff behaviour', hi: 'स्टाफ का व्यवहार' },
    { en: 'Packaging', hi: 'पैकेजिंग' },
  ],
  'Electronics Store': [
    { en: 'Product range', hi: 'उत्पादों की रेंज' },
    { en: 'Staff knowledge', hi: 'स्टाफ की जानकारी' },
    { en: 'Product guidance', hi: 'उत्पाद मार्गदर्शन' },
    { en: 'Pricing', hi: 'कीमत' },
    { en: 'Warranty support', hi: 'वारंटी सहायता' },
    { en: 'Demo experience', hi: 'डेमो अनुभव' },
    { en: 'Billing experience', hi: 'बिलिंग अनुभव' },
    { en: 'After-sales service', hi: 'बिक्री के बाद सेवा' },
  ],
  'Mobile Shop': [
    { en: 'Device options', hi: 'मोबाइल विकल्प' },
    { en: 'Staff assistance', hi: 'स्टाफ की मदद' },
    { en: 'Repair quality', hi: 'रिपेयर गुणवत्ता' },
    { en: 'Pricing', hi: 'कीमत' },
    { en: 'Original accessories', hi: 'असली एक्सेसरीज' },
    { en: 'Service speed', hi: 'सेवा की गति' },
    { en: 'After-sales support', hi: 'बिक्री के बाद सहायता' },
    { en: 'Billing experience', hi: 'बिलिंग अनुभव' },
  ],
  'Automobile Service': [
    { en: 'Service quality', hi: 'सर्विस की गुणवत्ता' },
    { en: 'Workmanship', hi: 'काम की सफाई' },
    { en: 'Timeliness', hi: 'समय पर डिलीवरी' },
    { en: 'Pricing transparency', hi: 'कीमत में पारदर्शिता' },
    { en: 'Staff communication', hi: 'स्टाफ का संवाद' },
    { en: 'Pickup & delivery', hi: 'पिकअप और डिलीवरी' },
    { en: 'Waiting area', hi: 'प्रतीक्षा क्षेत्र' },
    { en: 'Problem diagnosis', hi: 'समस्या की जांच' },
  ],
  Gym: [
    { en: 'Equipment quality', hi: 'उपकरणों की गुणवत्ता' },
    { en: 'Cleanliness', hi: 'साफ-सफाई' },
    { en: 'Trainer support', hi: 'ट्रेनर का सहयोग' },
    { en: 'Space & ventilation', hi: 'जगह और हवादार माहौल' },
    { en: 'Atmosphere', hi: 'माहौल' },
    { en: 'Membership value', hi: 'मेम्बरशिप की कीमत' },
    { en: 'Maintenance', hi: 'रखरखाव' },
    { en: 'Staff behaviour', hi: 'स्टाफ का व्यवहार' },
  ],
  Clinic: [
    { en: 'Doctor consultation', hi: 'डॉक्टर से परामर्श' },
    { en: 'Staff behaviour', hi: 'स्टाफ का व्यवहार' },
    { en: 'Appointment & wait time', hi: 'अपॉइंटमेंट और प्रतीक्षा समय' },
    { en: 'Hygiene & cleanliness', hi: 'स्वच्छता और साफ-सफाई' },
    { en: 'Clear explanation', hi: 'स्पष्ट जानकारी' },
    { en: 'Care quality', hi: 'इलाज की गुणवत्ता' },
    { en: 'Reception support', hi: 'रिसेप्शन सहायता' },
    { en: 'Pricing transparency', hi: 'फीस में पारदर्शिता' },
  ],
  'Travel Agency': [
    { en: 'Trip planning', hi: 'यात्रा योजना' },
    { en: 'Communication', hi: 'संवाद और जानकारी' },
    { en: 'Booking accuracy', hi: 'बुकिंग की सटीकता' },
    { en: 'Pricing transparency', hi: 'कीमत में पारदर्शिता' },
    { en: 'Customer support', hi: 'ग्राहक सहायता' },
    { en: 'Itinerary coordination', hi: 'यात्रा समन्वय' },
    { en: 'Punctuality', hi: 'समय की पाबंदी' },
    { en: 'Travel assistance', hi: 'यात्रा के दौरान सहायता' },
  ],
  'Educational Institute': [
    { en: 'Teaching quality', hi: 'शिक्षण की गुणवत्ता' },
    { en: 'Faculty support', hi: 'शिक्षकों का सहयोग' },
    { en: 'Study material', hi: 'अध्ययन सामग्री' },
    { en: 'Learning environment', hi: 'सीखने का माहौल' },
    { en: 'Doubt clearing', hi: 'शंका समाधान' },
    { en: 'Course structure', hi: 'कोर्स की संरचना' },
    { en: 'Administration', hi: 'प्रबंधन' },
    { en: 'Fee value', hi: 'फीस के अनुसार गुणवत्ता' },
  ],
  'Real Estate': [
    { en: 'Transparency', hi: 'पारदर्शिता' },
    { en: 'Market knowledge', hi: 'बाजार की जानकारी' },
    { en: 'Property options', hi: 'प्रॉपर्टी विकल्प' },
    { en: 'Communication', hi: 'संवाद' },
    { en: 'Site visit experience', hi: 'साइट विजिट अनुभव' },
    { en: 'Documentation support', hi: 'दस्तावेज सहायता' },
    { en: 'Responsiveness', hi: 'त्वरित प्रतिक्रिया' },
    { en: 'Guidance', hi: 'मार्गदर्शन' },
  ],
  Other: GENERAL_BILINGUAL_KEYWORDS,
};

export const GENERAL_KEYWORDS: readonly string[] = GENERAL_BILINGUAL_KEYWORDS.map((k) => k.en);

export const CATEGORY_KEYWORDS: Record<BusinessCategory, readonly string[]> = Object.fromEntries(
  BUSINESS_CATEGORIES.map((cat) => [
    cat,
    CATEGORY_BILINGUAL_KEYWORDS[cat].map((item) => item.en),
  ])
) as unknown as Record<BusinessCategory, readonly string[]>;

export function getBilingualKeywordsForCategory(category: string): readonly BilingualKeyword[] {
  return category in CATEGORY_BILINGUAL_KEYWORDS
    ? CATEGORY_BILINGUAL_KEYWORDS[category as BusinessCategory]
    : GENERAL_BILINGUAL_KEYWORDS;
}

export const MAX_CUSTOM_KEYWORDS = 20;
export const MAX_KEYWORD_LENGTH = 60;

export function normalizeKeywordText(value: string): string {
  return value.normalize('NFC').trim().replace(/\s+/g, ' ');
}

export function normalizeKeywordKey(value: string): string {
  return normalizeKeywordText(value).toLowerCase();
}

export function isHindiKeyword(value: string): boolean {
  return /[\u0900-\u097F]/.test(value);
}

export function splitCustomKeywordsByLanguage(customKeywords: string[]): {
  en: string[];
  hi: string[];
} {
  const en: string[] = [];
  const hi: string[] = [];
  for (const kw of customKeywords) {
    const cleaned = normalizeKeywordText(kw);
    if (!cleaned) continue;
    if (isHindiKeyword(cleaned)) {
      hi.push(cleaned);
    } else {
      en.push(cleaned);
    }
  }
  return { en, hi };
}

function hasMeaningfulCharacters(value: string): boolean {
  // Require at least one Unicode letter or number (covers Latin, Devanagari, digits, etc.)
  return /[\p{L}\p{N}]/u.test(value);
}

export function validateAndParseKeywordBatch(params: {
  rawInput: string;
  existingCustomKeywords: string[];
  category: string;
  disabledKeywords?: string[];
  maxCustom?: number;
}): {
  added: string[];
  errors: string[];
  skippedDuplicates: string[];
} {
  const maxCustom = params.maxCustom ?? MAX_CUSTOM_KEYWORDS;
  const rawParts = params.rawInput.split(/[,\n]/);
  const nonEmptyParts = rawParts.map(normalizeKeywordText).filter(Boolean);

  if (nonEmptyParts.length === 0) {
    return {
      added: [],
      errors: ['Enter at least one keyword before adding.'],
      skippedDuplicates: [],
    };
  }

  const existingKeys = new Set(params.existingCustomKeywords.map(normalizeKeywordKey));
  const bilingualDefaults = getBilingualKeywordsForCategory(params.category);
  const defaultEnMap = new Map(bilingualDefaults.map((p) => [normalizeKeywordKey(p.en), p]));
  const defaultHiMap = new Map(bilingualDefaults.map((p) => [normalizeKeywordKey(p.hi), p]));
  const disabledSet = new Set((params.disabledKeywords ?? []).map(normalizeKeywordKey));

  const added: string[] = [];
  const errors: string[] = [];
  const skippedDuplicates: string[] = [];
  const batchKeys = new Set<string>();

  for (const candidate of nonEmptyParts) {
    if (!hasMeaningfulCharacters(candidate)) {
      errors.push(`"${candidate}" is not a valid keyword.`);
      continue;
    }
    if (candidate.length > MAX_KEYWORD_LENGTH) {
      errors.push(`"${candidate.slice(0, 24)}…" exceeds the ${MAX_KEYWORD_LENGTH}-character limit.`);
      continue;
    }

    const key = normalizeKeywordKey(candidate);
    if (existingKeys.has(key) || batchKeys.has(key)) {
      skippedDuplicates.push(candidate);
      continue;
    }

    const matchedDefault = defaultEnMap.get(key) ?? defaultHiMap.get(key);
    if (matchedDefault) {
      const isDisabled =
        disabledSet.has(normalizeKeywordKey(matchedDefault.en)) ||
        disabledSet.has(normalizeKeywordKey(matchedDefault.hi));
      if (isDisabled) {
        errors.push(
          `"${candidate}" is currently a disabled default keyword for ${params.category}. Re-enable it in the Disabled Keywords section instead.`
        );
      } else {
        skippedDuplicates.push(candidate);
      }
      continue;
    }

    if (params.existingCustomKeywords.length + added.length >= maxCustom) {
      errors.push(`You can configure up to ${maxCustom} custom keywords per business.`);
      break;
    }

    batchKeys.add(key);
    added.push(candidate);
  }

  return { added, errors, skippedDuplicates };
}

export function validateEditedKeyword(params: {
  nextValue: string;
  index: number;
  existingCustomKeywords: string[];
  category: string;
}): { valid: boolean; normalized?: string; error?: string } {
  const normalized = normalizeKeywordText(params.nextValue);
  if (!normalized) {
    return { valid: false, error: 'Keyword cannot be empty. Use Delete if you want to remove it.' };
  }
  if (!hasMeaningfulCharacters(normalized)) {
    return { valid: false, error: 'Enter a valid keyword containing letters or numbers.' };
  }
  if (normalized.length > MAX_KEYWORD_LENGTH) {
    return { valid: false, error: `Keyword must be ${MAX_KEYWORD_LENGTH} characters or fewer.` };
  }

  const key = normalizeKeywordKey(normalized);
  const duplicateCustom = params.existingCustomKeywords.some(
    (kw, idx) => idx !== params.index && normalizeKeywordKey(kw) === key
  );
  if (duplicateCustom) {
    return { valid: false, error: `"${normalized}" already exists in custom keywords.` };
  }

  const bilingualDefaults = getBilingualKeywordsForCategory(params.category);
  const duplicateDefault = bilingualDefaults.some(
    (pair) => normalizeKeywordKey(pair.en) === key || normalizeKeywordKey(pair.hi) === key
  );
  if (duplicateDefault) {
    return {
      valid: false,
      error: `"${normalized}" is already a default keyword for ${params.category}.`,
    };
  }

  return { valid: true, normalized };
}

export function getKeywordsForBusiness(
  category: string,
  customKeywords: string[] = [],
  language: SupportedLanguage = 'en',
  disabledKeywords: string[] = []
): string[] {
  const bilingualList = getBilingualKeywordsForCategory(category);
  const disabledSet = new Set(disabledKeywords.map(normalizeKeywordKey).filter(Boolean));

  const seen = new Set<string>();
  const merged: string[] = [];

  for (const kw of customKeywords) {
    const trimmed = normalizeKeywordText(kw);
    if (!trimmed) continue;
    const kwIsHindi = isHindiKeyword(trimmed);
    // Keep English and Hindi customer views script-clean without mixing languages
    if (language === 'en' && kwIsHindi) continue;
    if (language === 'hi' && !kwIsHindi) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(trimmed);
    }
  }

  for (const pair of bilingualList) {
    const enKey = normalizeKeywordKey(pair.en);
    const hiKey = normalizeKeywordKey(pair.hi);
    if (disabledSet.has(enKey) || disabledSet.has(hiKey)) {
      continue;
    }
    const label = language === 'hi' ? pair.hi : pair.en;
    const key = normalizeKeywordKey(label);
    // Avoid duplicating a default keyword if the admin already added its EN or HI equivalent as a custom keyword
    if (!seen.has(key) && !seen.has(enKey) && !seen.has(hiKey)) {
      seen.add(key);
      merged.push(label);
    }
  }

  return merged;
}

export function translateKeywordBetweenLanguages(
  keyword: string,
  category: string,
  from: SupportedLanguage,
  to: SupportedLanguage
): string {
  if (from === to) return keyword;
  const key = normalizeKeywordKey(keyword);
  const bilingualList = getBilingualKeywordsForCategory(category);
  const match = bilingualList.find(
    (item) => normalizeKeywordKey(item[from]) === key
  );
  return match ? match[to] : keyword;
}

const ALLOWED_GOOGLE_HOSTS = new Set([
  'g.page',
  'www.g.page',
  'search.google.com',
  'maps.google.com',
  'www.google.com',
  'google.com',
  'maps.app.goo.gl',
  'goo.gl',
]);

export function validateGoogleReviewUrl(rawUrl: string): {
  valid: boolean;
  normalized?: string;
  error?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Google Review URL is required.' };
  }
  if (trimmed.length > 1000) {
    return { valid: false, error: 'URL is too long (maximum 1000 characters).' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: 'Enter a valid HTTPS URL (for example, https://g.page/r/... or https://maps.app.goo.gl/...).',
    };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'Google Review URL must use HTTPS.' };
  }

  const host = parsed.hostname.toLowerCase();
  const isRegionalGoogle = /^((www|maps)\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host);

  if (!ALLOWED_GOOGLE_HOSTS.has(host) && !isRegionalGoogle) {
    return {
      valid: false,
      error: 'URL must be a supported Google Maps or Google Review link (g.page, search.google.com, maps.google.com, maps.app.goo.gl, or google.com/maps).',
    };
  }

  if (host === 'google.com' || host === 'www.google.com' || isRegionalGoogle) {
    const pathLower = parsed.pathname.toLowerCase();
    const isMapsOrReview =
      host.startsWith('maps.') ||
      pathLower.startsWith('/maps') ||
      pathLower.startsWith('/search') ||
      pathLower.startsWith('/local/writereview');
    if (!isMapsOrReview) {
      return {
        valid: false,
        error: 'Google.com links must point to Google Maps or Google Review (/maps or /local/writereview).',
      };
    }
  }

  if (host === 'goo.gl' && !parsed.pathname.toLowerCase().startsWith('/maps')) {
    return {
      valid: false,
      error: 'Short goo.gl links must be Google Maps links (https://goo.gl/maps/...).',
    };
  }

  return { valid: true, normalized: parsed.toString() };
}

/** Returns true if the URL opens the Google Review dialog directly rather than a general Maps listing. */
export function isDirectGoogleReviewUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    const pathLower = parsed.pathname.toLowerCase().replace(/\/+$/, '');
    if (host === 'g.page' || host === 'www.g.page') {
      return pathLower.endsWith('/review');
    }
    if (
      host === 'search.google.com' ||
      host === 'google.com' ||
      host === 'www.google.com' ||
      /^((www)\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host)
    ) {
      return (
        pathLower === '/local/writereview' &&
        Boolean(parsed.searchParams.get('placeid')?.trim())
      );
    }
    return false;
  } catch {
    return false;
  }
}

/** Builds a direct Google write-review URL from a Google Place ID (or existing URL containing placeid). */
export function buildGoogleWriteReviewUrl(placeIdInput: string): {
  valid: boolean;
  url?: string;
  error?: string;
} {
  let candidate = placeIdInput.trim();
  if (!candidate) {
    return { valid: false, error: 'Enter a Google Place ID (for example, ChIJ...).' };
  }
  if (/^https?:\/\//i.test(candidate)) {
    try {
      const parsed = new URL(candidate);
      const extracted = parsed.searchParams.get('placeid')?.trim();
      if (extracted) {
        candidate = extracted;
      }
    } catch {
      // Fall through to standard validation
    }
  }
  if (!/^[A-Za-z0-9_-]{10,180}$/.test(candidate)) {
    return {
      valid: false,
      error: 'Enter a valid Google Place ID (letters, numbers, hyphens, or underscores; e.g. ChIJ...).',
    };
  }
  return {
    valid: true,
    url: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(candidate)}`,
  };
}

/** Validates and normalizes an optional public base URL; returns '' if unset or invalid. */
export function normalizePublicAppUrl(raw: string | undefined): string {
  const trimmed = raw?.trim().replace(/\/+$/, '') ?? '';
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    const cleanPath = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '');
    return `${parsed.origin}${cleanPath}`;
  } catch {
    return '';
  }
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9-]{2,64}$/.test(slug);
}

export const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'assets',
  'auth',
  'backup',
  'backups',
  'data',
  'health',
  'login',
  'logout',
  'public',
  'restore',
  'settings',
  'setup',
  'static',
]);

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug.trim().toLowerCase());
}

export const REVIEW_STYLES = ['natural', 'detailed', 'professional'] as const;

export type ReviewWritingStyle = (typeof REVIEW_STYLES)[number];

export const REVIEW_STYLE_OPTIONS: ReadonlyArray<{
  id: ReviewWritingStyle;
  label: string;
  description: string;
}> = [
  {
    id: 'natural',
    label: 'Natural',
    description: 'Friendly, conversational, and sounds like an everyday customer.',
  },
  {
    id: 'detailed',
    label: 'Detailed',
    description: 'Organizes all of your points into a fuller, clearer review without inventing details.',
  },
  {
    id: 'professional',
    label: 'Professional',
    description: 'Clear, polished, and well-structured while remaining genuine.',
  },
];

export const REVIEW_STYLE_OPTIONS_HI: ReadonlyArray<{
  id: ReviewWritingStyle;
  label: string;
  description: string;
}> = [
  {
    id: 'natural',
    label: 'सहज',
    description: 'सामान्य और आत्मीय भाषा, जो एक असली ग्राहक की तरह लगे।',
  },
  {
    id: 'detailed',
    label: 'विस्तृत',
    description: 'आपके सभी बिंदुओं को स्पष्ट और व्यवस्थित रूप में लिखे, बिना कुछ जोड़े।',
  },
  {
    id: 'professional',
    label: 'औपचारिक',
    description: 'स्पष्ट, सभ्य और सुव्यवस्थित भाषा, जो फिर भी स्वाभाविक लगे।',
  },
];

export function getReviewStyleOptions(language: SupportedLanguage = 'en') {
  return language === 'hi' ? REVIEW_STYLE_OPTIONS_HI : REVIEW_STYLE_OPTIONS;
}

export function isValidReviewStyle(value: unknown): value is ReviewWritingStyle {
  return typeof value === 'string' && (REVIEW_STYLES as readonly string[]).includes(value);
}

export interface BusinessRecord {
  id: string;
  name: string;
  category: BusinessCategory;
  description: string;
  googleReviewUrl: string;
  profilePhotoUrl: string;
  headerPhotoUrl: string;
  slug: string;
  customKeywords: string[];
  disabledKeywords: string[];
  connectLinks: ConnectLinksConfig;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  totalVisits: number;
  totalGenerations: number;
}

export interface PublicBusinessData {
  id: string;
  name: string;
  category: BusinessCategory;
  description: string;
  googleReviewUrl: string;
  profilePhotoUrl: string;
  headerPhotoUrl: string;
  slug: string;
  customKeywords: string[];
  disabledKeywords: string[];
  connectLinks: ConnectLinksConfig;
  active: boolean;
  brandName: string;
  tagline: string;
  aiAvailable: boolean;
}

export interface DailyStatPoint {
  date: string;
  pageVisits: number;
  generationCount: number;
}

export interface AdminOverviewData {
  totals: {
    totalBusinesses: number;
    activeBusinesses: number;
    inactiveBusinesses: number;
    totalPageVisits: number;
    totalGenerations: number;
  };
  dailyStats: DailyStatPoint[];
  recentActivity: BusinessRecord[];
}

export interface PlatformSettings {
  brandName: string;
  tagline: string;
  publicAppUrl: string;
  detectedOrigin: string;
  adminEmail: string;
  adminRole: string;
  envManagedAuth: boolean;
  aiConfigured: boolean;
  aiModel: string;
  rateLimitPerWindow: number;
  rateLimitWindowMinutes: number;
  databaseEngine: string;
  databaseConnected: boolean;
  firebaseConfigured: boolean;
  privacyZeroReviewStorage: boolean;
}
