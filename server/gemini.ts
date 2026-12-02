import crypto from 'node:crypto';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { ReviewWritingStyle, SupportedLanguage } from '../shared/constants.ts';

export const GEMINI_REVIEW_MODEL = 'gemini-4-hydrogen';
export const RATE_LIMIT_MAX_REQUESTS = 12;
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
export const GEMINI_REQUEST_TIMEOUT_MS = 18_000;
export const GEMINI_TOTAL_BUDGET_MS = 26_000;

const SYSTEM_INSTRUCTION = `You are an honest, human-sounding customer review writing assistant for TAPNEXX.

Your task is to help customers turn their notes, keywords, or descriptions into a clear, natural, realistic review that genuinely sounds like a real person sharing their own visit.

CORE RULES:
1. Use ONLY the information, sentiment, and facts supplied by the customer.
2. Convert short notes or keyword lists into smooth, complete, natural sentences — never just repeat raw keywords mechanically.
3. Organize the customer's points into a cohesive review with a natural flow (opening, body details, and a grounded closing when appropriate).
4. Match the review length to the amount of detail supplied:
   - Short notes (a few words or phrases): write a concise, complete review (2 to 3 natural sentences).
   - Longer descriptions (multiple details or observations): write a fuller, well-organized review (3 to 5 sentences) covering each point clearly.
5. Optional topic tags tapped by the customer are ONLY contextual hints. Mention a tapped topic ONLY if it fits the customer's actual words and sentiment — NEVER turn a tapped topic into an invented claim or assumed praise.

STRICT HONESTY POLICY:
- NEVER invent services, products, menu items, staff behaviour, events, wait times, prices, facilities, or facts the customer did not mention.
- NEVER turn a neutral, mixed, or negative experience into a positive one.
- NEVER hide, soften, or omit negative feedback supplied by the customer.
- NEVER add promotional hype, marketing buzzwords, or artificial praise (avoid clichés like "highly recommend to everyone!", "absolute perfection", "exceeded every expectation", "hidden gem", "5 stars").
- Preserve the customer's exact sentiment and perspective. Follow the requested output language naturally without unnecessary mixing of English and Hindi.

VARIATION & AUTHENTICITY:
- Sound like an ordinary human, not an automated template.
- Vary opening sentences and sentence rhythm naturally; avoid repeatedly opening with "I had a great experience at..." or "I recently visited...".
- Avoid unnecessary repetition or excessive adjectives.

CLARIFICATION RULE:
- Do NOT ask unnecessary follow-up questions if the customer shared any genuine impression, even if brief — write an honest review matching their words.
- ONLY if the input contains no real experience information at all (e.g., random letters or just a greeting), ask one brief clarification question rather than inventing details.

OUTPUT FORMAT:
- Return ONLY the review text (or one brief clarification question if no experience details exist).
- No surrounding quotation marks, no markdown, no bullet points, no labels or preamble.`;

const STYLE_DIRECTIVES: Record<ReviewWritingStyle, string> = {
  natural:
    'Writing Style: NATURAL — Friendly, conversational, everyday customer voice. Use simple, clear, relaxed phrasing that feels spontaneous and authentic.',
  detailed:
    'Writing Style: DETAILED — Organize every point the customer supplied into a fuller, informative review. Expand on the structure and flow of their observations with clear transitions, while strictly adding zero invented facts.',
  professional:
    'Writing Style: PROFESSIONAL — Clear, polished, well-structured, and courteous tone suitable for formal feedback, while remaining warm, direct, and genuinely human.',
};

const STRUCTURAL_VARIATIONS: readonly string[] = [
  'Structure approach: Start directly with the customer’s main impression or standout observation, then connect their supporting points smoothly.',
  'Structure approach: Open briefly with the visit context, group related observations naturally in the middle, and end with a grounded, understated closing line matching their sentiment.',
  'Structure approach: Lead with the specific aspect the customer highlighted first, weave in the remaining details with varied sentence lengths, and keep the ending concise.',
  'Structure approach: Use clean, direct first-person phrasing that moves smoothly from one customer point to the next without formulaic transitions.',
];

interface RateBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateBucket>();

export function checkRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSeconds?: number;
} {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const bucket = rateBuckets.get(clientKey) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = bucket.timestamps[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    rateBuckets.set(clientKey, bucket);
    return { allowed: false, retryAfterSeconds };
  }

  bucket.timestamps.push(now);
  rateBuckets.set(clientKey, bucket);

  if (rateBuckets.size > 5000) {
    for (const [key, value] of rateBuckets.entries()) {
      const fresh = value.timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        rateBuckets.delete(key);
      } else {
        value.timestamps = fresh;
      }
    }
  }

  return { allowed: true };
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: GEMINI_REQUEST_TIMEOUT_MS,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTimeoutLikeError(err: unknown): boolean {
  if (!err) {
    return false;
  }
  if (err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError')) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    msg.includes('GEMINI_TIMEOUT') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    lower.includes('timed out') ||
    lower.includes('timeout') ||
    lower.includes('aborted')
  );
}

function classifyInputLength(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (words <= 12) {
    return 'Input length guidance: The customer provided brief notes. Craft a complete, natural 2–3 sentence review that flows smoothly without padding or inventing facts.';
  }
  if (words <= 35) {
    return 'Input length guidance: The customer provided moderate detail. Craft a well-paced 3–4 sentence review covering all of their points clearly.';
  }
  return 'Input length guidance: The customer provided rich detail. Organize all of their observations cleanly into a thoughtful 4–5 sentence review without unnecessary repetition.';
}

export async function generateHonestReview(params: {
  businessName: string;
  category: string;
  customerExperience: string;
  selectedKeywords: string[];
  style?: ReviewWritingStyle;
  language?: SupportedLanguage;
  regenerate?: boolean;
  previousDraft?: string;
}): Promise<{ review: string; style: ReviewWritingStyle; language: SupportedLanguage }> {
  const ai = getClient();
  const style: ReviewWritingStyle = params.style ?? 'natural';
  const language: SupportedLanguage = params.language ?? 'en';
  const experience = params.customerExperience.trim();

  const languageDirective =
    language === 'hi'
      ? 'Output Language: HINDI (Devanagari script) — Write the review in natural, everyday Hindi that sounds like a real customer. Do not mix unnecessary English sentences unless quoting a proper business name or common everyday word used by the customer.'
      : 'Output Language: ENGLISH — Write the review in clear, natural English (however, if the customer wrote their entire note in another language such as Hindi, match the language the customer wrote in).';

  const keywordsBlock =
    params.selectedKeywords.length > 0
      ? `Optional topics tapped by the customer (strictly contextual — mention ONLY where directly consistent with the customer's written input, and NEVER invent praise or new claims from a tag): ${params.selectedKeywords.join(', ')}`
      : 'Optional topics tapped: None';

  const variationDirective =
    STRUCTURAL_VARIATIONS[crypto.randomInt(0, STRUCTURAL_VARIATIONS.length)];

  const previousDraftClean =
    typeof params.previousDraft === 'string' ? params.previousDraft.trim().slice(0, 1500) : '';

  const regenerateBlock = params.regenerate
    ? previousDraftClean
      ? `Regeneration requirement: Write a noticeably fresh version with a DIFFERENT opening sentence, different sentence structure, and varied word choices compared to the previous draft below — while keeping the exact same customer facts, sentiment, and meaning.\nPrevious draft to avoid repeating:\n"""${previousDraftClean}"""`
      : 'Regeneration requirement: Write a fresh version with a different opening sentence and varied phrasing while keeping the exact same facts, sentiment, and meaning.'
    : '';

  const userPrompt = [
    `Business: ${params.businessName} (Category: ${params.category})`,
    languageDirective,
    STYLE_DIRECTIVES[style],
    classifyInputLength(experience),
    variationDirective,
    keywordsBlock,
    `Customer's input:\n"""${experience}"""`,
    regenerateBlock,
    'Write the customer review now, following all honesty, language, and style guidelines strictly.',
  ]
    .filter(Boolean)
    .join('\n\n');

  let lastError: unknown;
  const maxAttempts = 2;
  const startedAt = Date.now();

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const remainingBudget = GEMINI_TOTAL_BUDGET_MS - (Date.now() - startedAt);
    if (remainingBudget <= 0) {
      throw new Error('GEMINI_TIMEOUT');
    }

    const attemptTimeoutMs = Math.min(GEMINI_REQUEST_TIMEOUT_MS, remainingBudget);
    const controller = new AbortController();
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, attemptTimeoutMs);

    try {
      const response = await ai.models.generateContent({
        model: GEMINI_REVIEW_MODEL,
        contents: userPrompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          abortSignal: controller.signal,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const text = (response.text ?? '').trim();
      if (!text) {
        throw new Error('Empty response from Gemini model.');
      }

      return { review: text, style, language };
    } catch (err) {
      if (timedOut || isTimeoutLikeError(err)) {
        throw new Error('GEMINI_TIMEOUT');
      }

      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isNonRetryable =
        msg.includes('GEMINI_NOT_CONFIGURED') ||
        msg.includes('API_KEY_INVALID') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('403') ||
        msg.includes('400') ||
        msg.includes('INVALID_ARGUMENT') ||
        msg.includes('404') ||
        msg.includes('NOT_FOUND') ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED');

      const remainingAfterError = GEMINI_TOTAL_BUDGET_MS - (Date.now() - startedAt);
      if (isNonRetryable || attempt === maxAttempts - 1 || remainingAfterError < 6_000) {
        throw err;
      }

      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Failed to generate review.');
}
