import { useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Info,
  Loader2,
  PenLine,
  RefreshCw,
  Zap,
} from 'lucide-react';
import {
  getKeywordsForBusiness,
  getReviewStyleOptions,
  isValidLanguage,
  translateKeywordBetweenLanguages,
  type PublicBusinessData,
  type ReviewWritingStyle,
  type SupportedLanguage,
} from '../../shared/constants';
import { api, ApiError, copyTextReliably, copyTextSynchronously } from '../lib/api';
import {
  buildQuickReviewDraft,
  getQuickExperienceOptions,
  type QuickExperience,
} from '../lib/quickReviewTemplates';
import { navigate } from '../lib/router';
import { ConnectWithUsSection } from './ConnectWithUsSection';
import { TapnexLogo } from './TapnexLogo';

interface CustomerReviewPageProps {
  slug: string;
  isPreview?: boolean;
}

type ReviewMethod = 'quick' | 'personalized';
type DraftSource = 'quick' | 'ai' | 'manual' | null;

const CUSTOMER_LANG_STORAGE_KEY = 'tapnexx_customer_lang';

/** Reads a previously saved customer language preference from localStorage safely. */
function readSavedCustomerLanguage(): SupportedLanguage | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(CUSTOMER_LANG_STORAGE_KEY);
    return isValidLanguage(stored) ? stored : null;
  } catch {
    return null;
  }
}

/** Persists the customer's explicit language toggle and keeps any ?lang= param synced. */
function saveCustomerLanguage(lang: SupportedLanguage): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOMER_LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota or restricted-iframe errors
  }

  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', lang);
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  } catch {
    // Ignore restricted history API environments
  }
}

/** Resolves initial customer language from URL ?lang=, saved preference, or browser locale. */
function resolveInitialCustomerLanguage(): SupportedLanguage {
  if (typeof window === 'undefined') return 'en';
  const urlLang = new URLSearchParams(window.location.search).get('lang')?.trim().toLowerCase();
  if (isValidLanguage(urlLang)) {
    return urlLang;
  }
  const saved = readSavedCustomerLanguage();
  if (saved) {
    return saved;
  }
  const browserLanguages =
    typeof navigator !== 'undefined' && Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : typeof navigator !== 'undefined' && navigator.language
        ? [navigator.language]
        : [];
  for (const entry of browserLanguages) {
    if (typeof entry === 'string' && entry.toLowerCase().startsWith('hi')) {
      return 'hi';
    }
  }
  return 'en';
}

const UI_COPY: Record<
  SupportedLanguage,
  {
    heading: string;
    subtitle: string;
    tabQuick: string;
    tabPersonalized: string;
    quickPrompt: string;
    quickTopicsTitle: string;
    quickTopicsHint: string;
    quickErrorSelect: string;
    quickCta: string;
    quickSwitchLink: string;
    personalLabel: string;
    personalPlaceholder: string;
    personalLangHint: string;
    personalDirectLangHint: string;
    personalTopicsTitle: string;
    personalTopicsHint: string;
    writingStyleTitle: string;
    personalMinError: string;
    personalManualError: string;
    useOwnWordsFallback: string;
    aiUnavailableNotice: string;
    useWordsCta: string;
    generateCta: string;
    generatingCta: string;
    skipAiLink: string;
    editReviewTitle: string;
    editHintOptional: string;
    editHintDefault: string;
    rephraseBtn: string;
    regenerateBtn: string;
    regeneratingBtn: string;
    copyReviewBtn: string;
    reviewCopiedBtn: string;
    continueToGoogleBtn: string;
    copiedConfirm: string;
    didNotOpen: string;
    openGoogleLink: string;
    clipboardBlocked: string;
    selectAllBtn: string;
    openGoogleBtn: string;
    manualHint: string;
    emptyDraftError: string;
    privacyNote: (brandName: string) => string;
  }
> = {
  en: {
    heading: 'Share Your Experience',
    subtitle:
      'Create a quick draft in seconds, or write your own experience in your own words.',
    tabQuick: 'Quick Review',
    tabPersonalized: 'Write My Own Experience',
    quickPrompt: 'How was your experience?',
    quickTopicsTitle: 'Optional topics to include',
    quickTopicsHint: 'Tap any topics that apply to your visit, or leave unselected.',
    quickErrorSelect: 'Please select Good, Average, or Not good first.',
    quickCta: 'CREATE QUICK REVIEW',
    quickSwitchLink: 'Want something more personal? Write My Own Experience',
    personalLabel: 'Tell us about your visit',
    personalPlaceholder: 'Tell us about your experience in your own words...',
    personalLangHint: 'Write in any language — we preserve your exact meaning and tone.',
    personalDirectLangHint: 'Write in any language — your exact wording will be copied to your draft.',
    personalTopicsTitle: 'Optional topics to mention',
    personalTopicsHint: 'Tap any that fit what you wrote, or leave unselected.',
    writingStyleTitle: 'Writing style',
    personalMinError:
      'Please write at least a few words about your experience so we can help put it into words accurately.',
    personalManualError: 'Write a few words about your experience first.',
    useOwnWordsFallback: 'Use my own words directly instead',
    aiUnavailableNotice:
      'AI review polishing is currently unavailable. You can still use your own words directly below, or create an instant Quick Review.',
    useWordsCta: 'USE MY WORDS DIRECTLY',
    generateCta: 'GENERATE MY REVIEW',
    generatingCta: 'GENERATING YOUR REVIEW...',
    skipAiLink: 'Or skip AI and use my words directly',
    editReviewTitle: 'Edit Review',
    editHintOptional:
      'Optional: add one personal detail below, or use this draft as written.',
    editHintDefault:
      'Review and edit freely so it accurately reflects your own experience.',
    rephraseBtn: 'Rephrase',
    regenerateBtn: 'Regenerate Review',
    regeneratingBtn: 'Regenerating...',
    copyReviewBtn: 'Copy Review',
    reviewCopiedBtn: 'Review Copied',
    continueToGoogleBtn: 'Continue to Google',
    copiedConfirm: 'Your review is copied. Paste it into Google and submit if you wish.',
    didNotOpen: "Didn't open automatically?",
    openGoogleLink: 'Tap here to open Google Reviews',
    clipboardBlocked:
      'Automatic clipboard access was blocked by your browser. Copy your review below:',
    selectAllBtn: 'Select All Text',
    openGoogleBtn: 'Open Google Reviews',
    manualHint:
      'Text selected — tap Copy (or press Ctrl+C / Cmd+C), then paste into Google and submit if you wish.',
    emptyDraftError: 'Your review text is empty. Add your review text before continuing.',
    privacyNote: (brandName: string) =>
      `You are always in full control. Nothing is posted automatically, and your review text is not stored by ${brandName}.`,
  },
  hi: {
    heading: 'अपना अनुभव साझा करें',
    subtitle: 'कुछ सेकंड में क्विक ड्राफ्ट बनाएं, या अपने शब्दों में अनुभव लिखें।',
    tabQuick: 'क्विक रिव्यू',
    tabPersonalized: 'अपना अनुभव लिखें',
    quickPrompt: 'आपका अनुभव कैसा रहा?',
    quickTopicsTitle: 'वैकल्पिक विषय (Optional)',
    quickTopicsHint: 'जो विषय आपके अनुभव से जुड़े हों उन्हें चुनें, या खाली छोड़ दें।',
    quickErrorSelect: 'कृपया पहले अच्छा, ठीक-ठाक या अच्छा नहीं चुनें।',
    quickCta: 'क्विक रिव्यू बनाएं',
    quickSwitchLink: 'अपने शब्दों में लिखना चाहते हैं? अपना अनुभव लिखें',
    personalLabel: 'अपनी विजिट के बारे में बताएं',
    personalPlaceholder: 'अपने शब्दों में अपना अनुभव लिखें...',
    personalLangHint: 'किसी भी भाषा में लिखें — हम आपका सही भाव और अर्थ बनाए रखते हैं।',
    personalDirectLangHint: 'किसी भी भाषा में लिखें — आपके लिखे शब्द सीधे ड्राफ्ट में उपयोग होंगे।',
    personalTopicsTitle: 'वैकल्पिक विषय चुनें',
    personalTopicsHint: 'जो विषय आपके अनुभव से मेल खाएं उन्हें चुनें, या खाली छोड़ दें।',
    writingStyleTitle: 'लिखने की शैली',
    personalMinError:
      'कृपया अपने अनुभव के बारे में कम से कम कुछ शब्द लिखें ताकि हम सही रिव्यू तैयार कर सकें।',
    personalManualError: 'पहले अपने अनुभव के बारे में कुछ शब्द लिखें।',
    useOwnWordsFallback: 'इसके बजाय सीधे अपने शब्द उपयोग करें',
    aiUnavailableNotice:
      'AI रिव्यू सहायता अभी उपलब्ध नहीं है। आप नीचे सीधे अपने शब्दों का उपयोग कर सकते हैं, या तुरंत क्विक रिव्यू बना सकते हैं।',
    useWordsCta: 'सीधे अपने शब्द उपयोग करें',
    generateCta: 'मेरा रिव्यू तैयार करें',
    generatingCta: 'रिव्यू तैयार हो रहा है...',
    skipAiLink: 'या बिना AI के सीधे अपने शब्द उपयोग करें',
    editReviewTitle: 'रिव्यू संपादित करें',
    editHintOptional:
      'वैकल्पिक: नीचे कोई निजी विवरण जोड़ें, या इस ड्राफ्ट का ऐसे ही उपयोग करें।',
    editHintDefault:
      'इसे अपनी इच्छानुसार पढ़ें और बदलें ताकि यह आपके असली अनुभव को दर्शाए।',
    rephraseBtn: 'दूसरा तरीका',
    regenerateBtn: 'नया ड्राफ्ट बनाएं',
    regeneratingBtn: 'तैयार हो रहा है...',
    copyReviewBtn: 'रिव्यू कॉपी करें',
    reviewCopiedBtn: 'रिव्यू कॉपी हो गया',
    continueToGoogleBtn: 'Google पर आगे बढ़ें',
    copiedConfirm:
      'आपका रिव्यू कॉपी हो गया है। Google में पेस्ट करें और चाहें तो सबमिट करें।',
    didNotOpen: 'अपने आप नहीं खुला?',
    openGoogleLink: 'Google Reviews खोलने के लिए यहाँ टैप करें',
    clipboardBlocked:
      'ब्राउज़र ने ऑटो कॉपी रोका है। नीचे से अपना रिव्यू कॉपी करें:',
    selectAllBtn: 'पूरा टेक्स्ट चुनें',
    openGoogleBtn: 'Google Reviews खोलें',
    manualHint:
      'टेक्स्ट चुना गया है — Copy दबाएं, फिर Google में पेस्ट करके सबमिट करें।',
    emptyDraftError: 'आपका रिव्यू खाली है। आगे बढ़ने से पहले कुछ टेक्स्ट जोड़ें।',
    privacyNote: (brandName: string) =>
      `पूरा नियंत्रण आपके हाथ में है। कुछ भी अपने आप पोस्ट नहीं होता, और ${brandName} आपका रिव्यू सेव नहीं करता।`,
  },
};

export function CustomerReviewPage({ slug, isPreview = false }: CustomerReviewPageProps) {
  const [business, setBusiness] = useState<PublicBusinessData | null>(null);
  const [notFoundBrand, setNotFoundBrand] = useState({
    brandName: 'TAPNEXX',
    tagline: 'One Tap. Endless Possibilities.',
  });
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [retryCounter, setRetryCounter] = useState(0);

  // Customer language preference (English / Hindi)
  const [language, setLanguage] = useState<SupportedLanguage>(() =>
    resolveInitialCustomerLanguage()
  );

  // Method switcher: Quick Review is Primary (default), Personalized AI is Secondary
  const [method, setMethod] = useState<ReviewMethod>('quick');

  // Quick Review state (zero API calls)
  const [quickExperience, setQuickExperience] = useState<QuickExperience | null>(null);
  const [quickVariantIndex, setQuickVariantIndex] = useState(0);
  const [quickError, setQuickError] = useState('');
  const [showOptionalDetailHint, setShowOptionalDetailHint] = useState(false);

  // Shared optional business-specific topic chips
  const [selectedKeywords, setSelectedKeywords] = useState<string[]>([]);

  // Personalized AI state (loaded/called ONLY when explicitly chosen)
  const [experienceText, setExperienceText] = useState('');
  const [reviewStyle, setReviewStyle] = useState<ReviewWritingStyle>('natural');
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');

  // Shared Review Draft state
  const [draft, setDraft] = useState('');
  const [draftSource, setDraftSource] = useState<DraftSource>(null);
  const [copyOnlyDone, setCopyOnlyDone] = useState(false);
  const [actionState, setActionState] = useState<'idle' | 'copied' | 'manual_fallback'>('idle');
  const [manualCopiedHint, setManualCopiedHint] = useState(false);

  const draftSectionRef = useRef<HTMLDivElement | null>(null);
  const draftTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fallbackTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const copy = UI_COPY[language];

  useEffect(() => {
    setLanguage(resolveInitialCustomerLanguage());
  }, [slug]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = language;
    return () => {
      document.documentElement.lang = 'en';
    };
  }, [language]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (notFound) {
      document.title = `Review Link Not Found · ${notFoundBrand.brandName}`;
    } else if (business) {
      document.title = `${business.name} · ${business.brandName}`;
    } else {
      document.title = notFoundBrand.brandName;
    }
  }, [business, notFound, notFoundBrand.brandName]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setLoadError('');
    setMethod('quick');
    setQuickExperience(null);
    setQuickVariantIndex(0);
    setQuickError('');
    setShowOptionalDetailHint(false);
    setSelectedKeywords([]);
    setExperienceText('');
    setReviewStyle('natural');
    setGenerateError('');
    setDraft('');
    setDraftSource(null);
    setCopyOnlyDone(false);
    setActionState('idle');

    api
      .getPublicBusiness(slug, isPreview)
      .then((res) => {
        if (cancelled) return;
        setBusiness(res.business);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
          setNotFoundBrand({
            brandName: 'TAPNEXX',
            tagline: 'One Tap. Endless Possibilities.',
          });
        } else {
          setLoadError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load this review page. Please check your connection and try again.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, isPreview, retryCounter]);

  const handleLanguageChange = (nextLang: SupportedLanguage) => {
    if (nextLang === language) return;
    if (business && selectedKeywords.length > 0) {
      const translated: string[] = [];
      const seen = new Set<string>();
      for (const kw of selectedKeywords) {
        const mapped = translateKeywordBetweenLanguages(kw, business.category, language, nextLang);
        const key = mapped.trim().toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          translated.push(mapped);
        }
      }
      setSelectedKeywords(translated);
    }
    setLanguage(nextLang);
    saveCustomerLanguage(nextLang);
    setQuickError('');
    setGenerateError('');
  };

  const toggleKeyword = (keyword: string) => {
    setSelectedKeywords((prev) =>
      prev.includes(keyword) ? prev.filter((k) => k !== keyword) : [...prev, keyword]
    );
  };

  // METHOD 1: Instant Client-Side Quick Review (Zero API / Zero Gemini)
  const handleCreateQuickReview = (nextVariant?: number) => {
    if (!business) return;
    if (!quickExperience) {
      setQuickError(copy.quickErrorSelect);
      return;
    }

    setQuickError('');
    setGenerateError('');
    setActionState('idle');

    const variant = nextVariant !== undefined ? nextVariant : 0;
    const result = buildQuickReviewDraft({
      businessName: business.name,
      experience: quickExperience,
      selectedTopics: selectedKeywords,
      variantIndex: variant,
      language,
    });

    setQuickVariantIndex(variant);
    setDraft(result.draft);
    setDraftSource('quick');
    setShowOptionalDetailHint(result.needsOptionalDetailHint);

    if (nextVariant === undefined) {
      window.setTimeout(() => {
        draftSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    }
  };

  const handleCycleQuickPhrasing = () => {
    if (!business || !quickExperience) return;
    handleCreateQuickReview((quickVariantIndex + 1) % 3);
  };

  // METHOD 2: Personalized AI Review (Calls Gemini ONLY when user clicks)
  const handleGenerateAiReview = async (
    regenerate = false,
    styleOverride?: ReviewWritingStyle
  ) => {
    if (!business || !business.aiAvailable || generating) return;
    setGenerateError('');
    setQuickError('');
    setActionState('idle');
    setCopyOnlyDone(false);

    const trimmed = experienceText.trim();
    const words = trimmed.split(/\s+/).filter(Boolean);
    if (trimmed.length < 10 || words.length < 2) {
      setGenerateError(copy.personalMinError);
      return;
    }

    const activeStyle = styleOverride ?? reviewStyle;

    setGenerating(true);
    try {
      const res = await api.generateReview({
        slug: business.slug,
        experience: trimmed,
        selectedKeywords,
        style: activeStyle,
        language,
        regenerate,
        previousDraft: regenerate && draft.trim() ? draft.trim() : undefined,
      });
      setDraft(res.review);
      setDraftSource('ai');
      setShowOptionalDetailHint(false);
      window.setTimeout(() => {
        draftSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 80);
    } catch (err) {
      setGenerateError(
        err instanceof ApiError
          ? err.message
          : 'Could not generate your review right now. Please try again.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleUseOwnWords = () => {
    const trimmed = experienceText.trim();
    if (!trimmed) {
      setGenerateError(copy.personalManualError);
      return;
    }
    setGenerateError('');
    setDraft(trimmed);
    setDraftSource('manual');
    setShowOptionalDetailHint(false);
    setCopyOnlyDone(false);
    setActionState('idle');
    window.setTimeout(() => {
      draftSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleCopyReviewOnly = async () => {
    const textToCopy = draft.trim();
    if (!textToCopy) {
      setGenerateError(copy.emptyDraftError);
      return;
    }
    const copied = await copyTextReliably(textToCopy);
    if (copied) {
      setCopyOnlyDone(true);
      setActionState('idle');
      window.setTimeout(() => setCopyOnlyDone(false), 2600);
    } else {
      setCopyOnlyDone(false);
      setActionState('manual_fallback');
    }
  };

  /**
   * Triggered synchronously during the genuine user tap on the native <a target="_blank"> link.
   * Never calls e.preventDefault() when valid so iOS Safari and mobile WebViews preserve the
   * user-gesture navigation without popup blocking, while copying the review text immediately.
   */
  const handleContinueToGoogleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!business) {
      e.preventDefault();
      return;
    }
    const textToCopy = draft.trim();
    if (!textToCopy) {
      e.preventDefault();
      setGenerateError(copy.emptyDraftError);
      return;
    }

    setCopyOnlyDone(false);

    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
      // Initiate clipboard write synchronously inside the click gesture without blocking navigation
      navigator.clipboard
        .writeText(textToCopy)
        .then(() => {
          setActionState('copied');
        })
        .catch(() => {
          const syncOk = copyTextSynchronously(textToCopy);
          setActionState(syncOk ? 'copied' : 'manual_fallback');
        });
    } else {
      const syncOk = copyTextSynchronously(textToCopy);
      setActionState(syncOk ? 'copied' : 'manual_fallback');
    }
  };

  const handleSelectFallbackText = () => {
    const el = fallbackTextareaRef.current || draftTextareaRef.current;
    if (!el) return;
    el.focus();
    el.select();
    el.setSelectionRange(0, el.value.length);
    setManualCopiedHint(true);
  };

  // Loading Skeleton
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
        <header className="bg-white border-b border-slate-200 px-5 h-14 flex items-center justify-center">
          <TapnexLogo compact />
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl p-7 space-y-4">
            <div className="h-6 w-48 bg-slate-100 rounded animate-pulse" />
            <div className="h-4 w-72 bg-slate-100 rounded animate-pulse" />
            <div className="grid grid-cols-3 gap-3">
              <div className="h-14 bg-[#F5F7FA] rounded-xl animate-pulse" />
              <div className="h-14 bg-[#F5F7FA] rounded-xl animate-pulse" />
              <div className="h-14 bg-[#F5F7FA] rounded-xl animate-pulse" />
            </div>
            <div className="h-12 w-full bg-slate-200 rounded-xl animate-pulse" />
          </div>
        </main>
      </div>
    );
  }

  // Not Found or Network Error
  if (notFound || loadError || !business) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
        {isPreview && (
          <div className="bg-[#101827] text-white px-4 py-2 text-xs flex items-center justify-center gap-3">
            <span>Admin Preview</span>
            <button
              type="button"
              onClick={() => navigate('/admin/businesses')}
              className="text-[#35C6D9] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Dashboard
            </button>
          </div>
        )}
        <header className="bg-white border-b border-slate-200 px-5 h-14 flex items-center justify-center">
          <TapnexLogo brandName={notFoundBrand.brandName} compact />
        </header>
        <main className="flex-1 flex items-center justify-center p-5">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
            <h1 className="text-xl font-bold text-[#101827]">
              {notFound ? 'Review Link Not Found' : 'Unable to Load Page'}
            </h1>
            <p className="text-sm text-[#4C586B] leading-relaxed">
              {notFound
                ? 'This TAPNEXX link is not associated with an active business. Please check the QR code or NFC card and try again.'
                : loadError}
            </p>
            {!notFound && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setRetryCounter((n) => n + 1)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#101827] hover:bg-[#1A253A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4 text-[#35C6D9]" />
                  <span>Try Again</span>
                </button>
              </div>
            )}
          </div>
        </main>
        <footer className="py-5 text-center text-xs text-[#8793A5]">
          {notFoundBrand.brandName} · {notFoundBrand.tagline}
        </footer>
      </div>
    );
  }

  // Inactive Business State
  if (!business.active) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
        {isPreview && (
          <div className="bg-[#101827] text-white px-4 py-2 text-xs flex items-center justify-center gap-3">
            <span>Admin Preview (Inactive Status)</span>
            <button
              type="button"
              onClick={() => navigate('/admin/businesses')}
              className="text-[#35C6D9] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Dashboard
            </button>
          </div>
        )}
        <header className="bg-white border-b border-slate-200 px-5 h-14 flex items-center justify-center">
          <TapnexLogo brandName={business.brandName} compact />
        </header>
        <main className="flex-1 flex items-center justify-center p-5">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
            <p className="text-xs font-medium text-[#4C586B]">{business.name}</p>
            <h1 className="text-xl font-bold text-[#101827]">
              Review Page Currently Unavailable
            </h1>
            <p className="text-sm text-[#4C586B] leading-relaxed">
              This review assistance link is temporarily paused. Please reach out to {business.name}{' '}
              directly if you would like to share feedback.
            </p>
          </div>
        </main>
        <footer className="py-5 text-center text-xs text-[#8793A5]">
          {business.brandName} · {business.tagline}
        </footer>
      </div>
    );
  }

  const optionalKeywords = getKeywordsForBusiness(
    business.category,
    business.customKeywords,
    language,
    business.disabledKeywords ?? []
  );
  const quickExperienceOptions = getQuickExperienceOptions(language);
  const styleOptions = getReviewStyleOptions(language);
  const aiAvailable = Boolean(business.aiAvailable);
  const hasDraft = draftSource !== null;

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
      {/* Subtle Preview Return Bar (only visible when opened via Admin Preview) */}
      {isPreview && (
        <div className="bg-[#101827] text-[#F5F7FA] px-4 py-2 text-xs flex items-center justify-between sm:justify-center gap-4">
          <span className="text-[#8793A5]">Admin Preview · Visits not counted</span>
          <button
            type="button"
            onClick={() => navigate(`/admin/businesses/${business.id}`)}
            className="text-[#35C6D9] font-medium hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Business Details
          </button>
        </div>
      )}

      {/* Minimal Universal TAPNEXX Header (Mobile height <= 56px) */}
      <header className="sticky top-0 z-20 h-14 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto h-full flex items-center justify-between gap-3">
          <TapnexLogo brandName={business.brandName} compact />
          <div className="flex items-center gap-2.5 min-w-0">
            <p className="hidden sm:block text-sm font-semibold text-[#101827] truncate max-w-[200px]">
              {business.name}
            </p>
            {/* Compact Bilingual EN / हिंदी Switcher */}
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#F5F7FA] border border-slate-200 shrink-0"
            >
              <button
                type="button"
                aria-pressed={language === 'en'}
                onClick={() => handleLanguageChange('en')}
                className={`min-h-[30px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  language === 'en'
                    ? 'bg-[#101827] text-white'
                    : 'text-[#4C586B] hover:text-[#101827]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                aria-pressed={language === 'hi'}
                onClick={() => handleLanguageChange('hi')}
                className={`min-h-[30px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  language === 'hi'
                    ? 'bg-[#101827] text-white'
                    : 'text-[#4C586B] hover:text-[#101827]'
                }`}
              >
                हिंदी
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Mobile-First Customer Flow */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 lg:p-10 space-y-7">
          {/* Heading & Subtle Business Context */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#0E8A9B]">
              {business.name}
              <span aria-hidden="true" className="text-slate-300 mx-1.5">·</span>
              <span className="text-[#4C586B]">{business.category}</span>
            </p>
            {business.description.trim() && (
              <p className="text-xs sm:text-sm text-[#4C586B] leading-relaxed">
                {business.description.trim()}
              </p>
            )}
            <h1 className="text-2xl sm:text-3xl font-bold text-[#101827] tracking-tight leading-tight">
              {copy.heading}
            </h1>
            <p className="text-sm sm:text-base text-[#4C586B] leading-relaxed">
              {copy.subtitle}
            </p>
          </div>

          {/* Two-Method Selector (Primary: Quick Review | Secondary: Write My Own Experience) */}
          <div
            role="tablist"
            aria-label="Choose review creation method"
            className="grid grid-cols-2 gap-1.5 p-1 bg-[#F5F7FA] border border-slate-200 rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={method === 'quick'}
              onClick={() => {
                setMethod('quick');
                setGenerateError('');
              }}
              className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                method === 'quick'
                  ? 'bg-[#101827] text-white shadow-xs'
                  : 'text-[#4C586B] hover:text-[#101827]'
              }`}
            >
              <Zap
                className={`w-4 h-4 shrink-0 ${
                  method === 'quick' ? 'text-[#35C6D9]' : 'text-[#8793A5]'
                }`}
              />
              <span>{copy.tabQuick}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={method === 'personalized'}
              onClick={() => {
                setMethod('personalized');
                setQuickError('');
              }}
              className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                method === 'personalized'
                  ? 'bg-[#101827] text-white shadow-xs'
                  : 'text-[#4C586B] hover:text-[#101827]'
              }`}
            >
              <PenLine
                className={`w-4 h-4 shrink-0 ${
                  method === 'personalized' ? 'text-[#35C6D9]' : 'text-[#8793A5]'
                }`}
              />
              <span className="truncate">{copy.tabPersonalized}</span>
            </button>
          </div>

          {/* =============================================================== */}
          {/* METHOD 1: QUICK REVIEW (PRIMARY — INSTANT, CLIENT-SIDE ONLY)    */}
          {/* =============================================================== */}
          {method === 'quick' && (
            <div className="space-y-6">
              {/* Experience Selection */}
              <div className="space-y-3">
                <p className="text-base font-semibold text-[#101827]">
                  {copy.quickPrompt}
                </p>
                <div
                  className="grid grid-cols-3 gap-2.5 sm:gap-3"
                  role="radiogroup"
                  aria-label={copy.quickPrompt}
                >
                  {quickExperienceOptions.map((opt) => {
                    const isSelected = quickExperience === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => {
                          setQuickExperience(opt.id);
                          setQuickError('');
                        }}
                        className={`min-h-[54px] px-3 py-3 rounded-xl border text-sm sm:text-base font-semibold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'bg-[#101827] border-[#101827] text-white shadow-xs'
                            : 'bg-white border-slate-300 text-[#101827] hover:border-[#35C6D9] hover:bg-[#F5F7FA]'
                        }`}
                      >
                        {isSelected && (
                          <Check className="w-4 h-4 text-[#35C6D9] shrink-0" />
                        )}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Business-Specific Topic Chips */}
              {optionalKeywords.length > 0 && (
                <div className="space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-[#101827]">
                      {copy.quickTopicsTitle}
                    </p>
                    <p className="text-xs text-[#4C586B] mt-0.5">
                      {copy.quickTopicsHint}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2" role="group" aria-label={copy.quickTopicsTitle}>
                    {optionalKeywords.map((kw) => {
                      const selected = selectedKeywords.includes(kw);
                      return (
                        <button
                          key={kw}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleKeyword(kw)}
                          className={`min-h-[42px] px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                            selected
                              ? 'bg-[#101827] border-[#101827] text-white'
                              : 'bg-white border-slate-200 text-[#101827] hover:border-[#35C6D9] hover:bg-[#F5F7FA]'
                          }`}
                        >
                          {selected && (
                            <Check className="w-3.5 h-3.5 text-[#35C6D9] inline-block mr-1.5 -mt-0.5" />
                          )}
                          {kw}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {quickError && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2.5 text-sm text-red-700"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{quickError}</span>
                </div>
              )}

              {/* Instant Client-Side CTA */}
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => handleCreateQuickReview()}
                  className="w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-[#101827] hover:bg-[#1A253A] active:scale-[0.99] text-white text-sm sm:text-base font-bold tracking-wide transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Zap className="w-4 h-4 text-[#35C6D9] shrink-0" />
                  <span>{copy.quickCta}</span>
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('personalized');
                      setQuickError('');
                    }}
                    className="text-xs sm:text-sm font-medium text-[#4C586B] hover:text-[#101827] py-1.5 underline underline-offset-4 decoration-slate-300 hover:decoration-[#35C6D9] transition-colors cursor-pointer"
                  >
                    {copy.quickSwitchLink}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* METHOD 2: PERSONALIZED AI REVIEW (SECONDARY — GEMINI ON DEMAND) */}
          {/* =============================================================== */}
          {method === 'personalized' && (
            <div className="space-y-6">
              {!aiAvailable && (
                <div
                  role="status"
                  className="rounded-xl bg-[#F5F7FA] border border-slate-200 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-[#4C586B]"
                >
                  <Info className="w-4 h-4 text-[#0E8A9B] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{copy.aiUnavailableNotice}</p>
                </div>
              )}

              <div className="space-y-2">
                <label
                  htmlFor="customer-experience"
                  className="block text-sm font-semibold text-[#101827]"
                >
                  {copy.personalLabel}
                </label>
                <textarea
                  id="customer-experience"
                  rows={5}
                  maxLength={2000}
                  value={experienceText}
                  onChange={(e) => {
                    setExperienceText(e.target.value);
                    if (generateError) setGenerateError('');
                  }}
                  placeholder={copy.personalPlaceholder}
                  className="w-full rounded-xl border border-slate-300 bg-[#F5F7FA]/60 focus:bg-white px-4 py-3.5 text-base text-[#101827] placeholder:text-[#8793A5] leading-relaxed focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25 transition resize-y min-h-[136px]"
                />
                <div className="flex items-center justify-between text-xs text-[#8793A5]">
                  <span>{aiAvailable ? copy.personalLangHint : copy.personalDirectLangHint}</span>
                  <span className="tabular-nums shrink-0 ml-2">{experienceText.length}/2000</span>
                </div>
              </div>

              {/* Optional Business-Specific Topic Chips (used when AI assists phrasing) */}
              {aiAvailable && optionalKeywords.length > 0 && (
                <div className="space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-[#101827]">
                      {copy.personalTopicsTitle}
                    </p>
                    <p className="text-xs text-[#4C586B] mt-0.5">
                      {copy.personalTopicsHint}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2" role="group" aria-label={copy.personalTopicsTitle}>
                    {optionalKeywords.map((kw) => {
                      const selected = selectedKeywords.includes(kw);
                      return (
                        <button
                          key={kw}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleKeyword(kw)}
                          className={`min-h-[42px] px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                            selected
                              ? 'bg-[#101827] border-[#101827] text-white'
                              : 'bg-white border-slate-200 text-[#101827] hover:border-[#35C6D9] hover:bg-[#F5F7FA]'
                          }`}
                        >
                          {selected && (
                            <Check className="w-3.5 h-3.5 text-[#35C6D9] inline-block mr-1.5 -mt-0.5" />
                          )}
                          {kw}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Writing Style Selector (Natural, Detailed, Professional) */}
              {aiAvailable && (
                <div className="space-y-2.5">
                  <div>
                    <p className="text-xs font-semibold text-[#101827]">{copy.writingStyleTitle}</p>
                    <p className="text-xs text-[#4C586B] mt-0.5">
                      {styleOptions.find((s) => s.id === reviewStyle)?.description}
                    </p>
                  </div>
                  <div
                    className="grid grid-cols-3 gap-2"
                    role="radiogroup"
                    aria-label={copy.writingStyleTitle}
                  >
                    {styleOptions.map((opt) => {
                      const isSelected = reviewStyle === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => setReviewStyle(opt.id)}
                          className={`min-h-[46px] px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                            isSelected
                              ? 'bg-[#101827] border-[#101827] text-white shadow-xs'
                              : 'bg-white border-slate-300 text-[#101827] hover:border-[#35C6D9] hover:bg-[#F5F7FA]'
                          }`}
                        >
                          {isSelected && (
                            <Check className="w-3.5 h-3.5 text-[#35C6D9] shrink-0" />
                          )}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {generateError && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 border border-red-200 px-4 py-3.5 flex items-start gap-2.5 text-sm text-red-700"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <p>{generateError}</p>
                    {aiAvailable && experienceText.trim().length >= 10 && (
                      <button
                        type="button"
                        onClick={handleUseOwnWords}
                        className="text-xs font-semibold text-[#101827] underline underline-offset-2 cursor-pointer"
                      >
                        {copy.useOwnWordsFallback}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {aiAvailable ? (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => handleGenerateAiReview(false)}
                    className="w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-[#101827] hover:bg-[#1A253A] active:scale-[0.99] text-white text-sm sm:text-base font-bold tracking-wide transition-all disabled:opacity-65 inline-flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="w-5 h-5 text-[#35C6D9] animate-spin" />
                        <span>{copy.generatingCta}</span>
                      </>
                    ) : (
                      <span>{copy.generateCta}</span>
                    )}
                  </button>

                  {experienceText.trim().length >= 10 && (
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={handleUseOwnWords}
                        className="text-xs font-medium text-[#4C586B] hover:text-[#101827] py-1.5 cursor-pointer"
                      >
                        {copy.skipAiLink}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleUseOwnWords}
                  className="w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-[#101827] hover:bg-[#1A253A] active:scale-[0.99] text-white text-sm sm:text-base font-bold tracking-wide transition-all inline-flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <PenLine className="w-4 h-4 text-[#35C6D9] shrink-0" />
                  <span>{copy.useWordsCta}</span>
                </button>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* SHARED REVIEW DRAFT & FINAL COPY + OPEN GOOGLE ACTION           */}
          {/* =============================================================== */}
          {hasDraft && (
            <div
              ref={draftSectionRef}
              className="pt-7 border-t border-slate-200 space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#101827]">
                    {copy.editReviewTitle}
                  </h2>
                  <p className="text-xs text-[#4C586B] mt-0.5">
                    {showOptionalDetailHint ? copy.editHintOptional : copy.editHintDefault}
                  </p>
                </div>

                {draftSource === 'quick' && quickExperience && (
                  <button
                    type="button"
                    onClick={handleCycleQuickPhrasing}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#F5F7FA] hover:bg-slate-200/70 border border-slate-200 text-xs font-medium text-[#101827] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#0E8A9B]" />
                    {copy.rephraseBtn}
                  </button>
                )}

                {draftSource === 'ai' && aiAvailable && (
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => handleGenerateAiReview(true)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#F5F7FA] hover:bg-slate-200/70 border border-slate-200 text-xs font-medium text-[#101827] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 text-[#0E8A9B] ${generating ? 'animate-spin' : ''}`}
                    />
                    {generating ? copy.regeneratingBtn : copy.regenerateBtn}
                  </button>
                )}
              </div>

              <textarea
                ref={draftTextareaRef}
                aria-label={copy.editReviewTitle}
                rows={5}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (actionState !== 'idle') setActionState('idle');
                  if (copyOnlyDone) setCopyOnlyDone(false);
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-base text-[#101827] leading-relaxed focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25 transition resize-y min-h-[132px]"
              />

              {/* Customer Final Actions: Copy Review + Continue to Google */}
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleCopyReviewOnly}
                  className="sm:w-auto sm:min-w-[170px] min-h-[52px] px-5 py-3 rounded-xl bg-[#F5F7FA] hover:bg-slate-200/70 border border-slate-300 text-[#101827] text-sm font-bold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  {copyOnlyDone ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{copy.reviewCopiedBtn}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-[#0E8A9B] shrink-0" />
                      <span>{copy.copyReviewBtn}</span>
                    </>
                  )}
                </button>

                <a
                  href={business.googleReviewUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleContinueToGoogleClick}
                  className="flex-1 min-h-[54px] px-6 py-3.5 rounded-xl bg-[#35C6D9] hover:bg-[#2bb4c6] active:scale-[0.99] text-[#101827] text-sm sm:text-base font-extrabold tracking-wide transition-all inline-flex items-center justify-center gap-2.5 shadow-sm whitespace-nowrap cursor-pointer"
                >
                  <span>{copy.continueToGoogleBtn}</span>
                  <ExternalLink className="w-4 h-4 shrink-0" />
                </a>
              </div>

              {/* Confirmation Message after Copy & Open */}
              {actionState === 'copied' && (
                <div
                  role="status"
                  className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2.5"
                >
                  <div className="flex items-start gap-2.5 text-sm font-medium text-emerald-900">
                    <Check className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <p>{copy.copiedConfirm}</p>
                  </div>
                  <p className="text-xs text-emerald-800 pl-7">
                    {copy.didNotOpen}{' '}
                    <a
                      href={business.googleReviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold underline underline-offset-2 text-[#101827]"
                    >
                      {copy.openGoogleLink}
                    </a>
                    .
                  </p>
                </div>
              )}

              {/* Visible Manual Copy Fallback if Clipboard Access Fails */}
              {actionState === 'manual_fallback' && (
                <div
                  role="status"
                  className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-3"
                >
                  <p className="text-sm font-semibold text-amber-950">
                    {copy.clipboardBlocked}
                  </p>
                  <textarea
                    ref={fallbackTextareaRef}
                    readOnly
                    rows={3}
                    value={draft}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-[#101827] select-all"
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleSelectFallbackText}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#101827] text-white text-xs font-semibold cursor-pointer"
                    >
                      {copy.selectAllBtn}
                    </button>
                    <a
                      href={business.googleReviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3.5 py-2 rounded-lg bg-white border border-amber-300 text-xs font-semibold text-[#101827] inline-flex items-center gap-1.5"
                    >
                      {copy.openGoogleBtn}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  {manualCopiedHint && (
                    <p className="text-xs text-amber-900">
                      {copy.manualHint}
                    </p>
                  )}
                </div>
              )}

              <p className="text-xs text-[#8793A5] text-center leading-relaxed">
                {copy.privacyNote(business.brandName)}
              </p>
            </div>
          )}
        </div>

        {/* Optional Business-Specific Connect With Us Section (Hidden if 0 links active) */}
        <ConnectWithUsSection
          businessName={business.name}
          connectLinks={business.connectLinks}
          language={language}
        />
      </main>

      {/* Quiet Brand Footer */}
      <footer className="py-6 px-4 text-center text-xs text-[#8793A5]">
        <span>{business.brandName}</span>
        <span aria-hidden="true" className="mx-1.5">·</span>
        <span>{business.tagline}</span>
      </footer>
    </div>
  );
}
