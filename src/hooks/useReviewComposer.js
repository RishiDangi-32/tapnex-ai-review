import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  getKeywordsForBusiness,
  translateKeywordBetweenLanguages,
} from '../../shared/constants';
import { api } from '../lib/api';
import { cropImageFileToDataUrl } from '../lib/imageCrop';
import {
  CONFIG,
  CONFETTI_COLORS,
  PALETTE,
  STORAGE_KEY_HEADER_PHOTO,
  STORAGE_KEY_LANG,
  STORAGE_KEY_PHOTO,
} from '../config.js';
import { TOPICS, composeQuickReview, getTranslations } from '../i18n.js';

function readInitialLang() {
  try {
    return localStorage.getItem(STORAGE_KEY_LANG) === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

function readStoredDataUrl(key) {
  try {
    const saved = localStorage.getItem(key);
    return saved && saved.startsWith('data:image/') ? saved : '';
  } catch {
    return '';
  }
}

function copySyncFallback(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

async function copyTextSafe(text) {
  if (typeof window !== 'undefined' && window.isSecureContext && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return copySyncFallback(text);
    }
  }
  return copySyncFallback(text);
}

export function getMoodStarCount(mood) {
  if (mood === 'good') return 5;
  if (mood === 'average') return 3;
  if (mood === 'not_good') return 2;
  return 0;
}

export function useReviewComposer({
  business = null,
  reducedMotion = false,
} = {}) {
  const [lang, setLangState] = useState(readInitialLang);
  const [tab, setTab] = useState('quick');
  const [mood, setMood] = useState(null);
  const [selectedTopics, setSelectedTopics] = useState([]);
  const [rewordIndex, setRewordIndex] = useState(0);
  const [rewordRotation, setRewordRotation] = useState(0);
  const [quickError, setQuickError] = useState('');

  const [displayedQuickText, setDisplayedQuickText] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const [writeRating, setWriteRating] = useState(0);
  const [writeText, setWriteText] = useState('');
  const [polishing, setPolishing] = useState(false);

  // Local overrides (used in /vashtramm standalone via localStorage, or optimistic preview edits for DB businesses)
  const [localProfilePhoto, setLocalProfilePhoto] = useState(() =>
    business ? '' : readStoredDataUrl(STORAGE_KEY_PHOTO)
  );
  const [localHeaderPhoto, setLocalHeaderPhoto] = useState(() =>
    business ? '' : readStoredDataUrl(STORAGE_KEY_HEADER_PHOTO)
  );
  const [savedProfileOverride, setSavedProfileOverride] = useState(null);
  const [savedHeaderOverride, setSavedHeaderOverride] = useState(null);
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);
  const [headerLoadFailed, setHeaderLoadFailed] = useState(false);

  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submittedReview, setSubmittedReview] = useState('');
  const [copiedOk, setCopiedOk] = useState(true);
  const [redirectOpened, setRedirectOpened] = useState(false);

  const [toast, setToast] = useState(null);

  const redirectTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const typingTimerRef = useRef(null);

  const activeBusinessName = business ? business.name : CONFIG.businessName;
  const activeCategory = business ? business.category : 'Restaurant';
  const activeDescription = business ? business.description : '';
  const activeGoogleReviewUrl = business ? business.googleReviewUrl : CONFIG.googleReviewUrl;
  const activeDirectionsUrl = business
    ? business.connectLinks?.googleMaps?.enabled
      ? business.connectLinks.googleMaps.value
      : ''
    : CONFIG.directionsUrl || '';
  const activeBrandName = business ? business.brandName : 'TAPNEXX';
  const activeTagline = business ? business.tagline : 'One Tap. Endless Possibilities.';
  const aiAvailable = Boolean(business?.aiAvailable);

  const allowPhotoUpload = !business && Boolean(CONFIG.allowPhotoUpload);

  const t = useMemo(
    () =>
      getTranslations(lang, {
        businessName: activeBusinessName,
        category: activeCategory,
        brandName: activeBrandName,
        tagline: activeTagline,
      }),
    [lang, activeBusinessName, activeCategory, activeBrandName, activeTagline]
  );

  const showToast = useCallback((message, tone = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  // Reset overrides when switching to another business slug
  useEffect(() => {
    setSavedProfileOverride(null);
    setSavedHeaderOverride(null);
    setProfileLoadFailed(false);
    setHeaderLoadFailed(false);
  }, [business?.id]);

  // Dynamic topics per business or default Vashtramm topics
  const topicOptions = useMemo(() => {
    if (business) {
      return getKeywordsForBusiness(
        business.category,
        business.customKeywords,
        lang,
        business.disabledKeywords ?? []
      );
    }
    return TOPICS.map((item) => item[lang]);
  }, [business, lang]);

  const setLang = useCallback(
    (nextLang) => {
      if (nextLang === lang) return;
      if (business) {
        setSelectedTopics((prev) =>
          Array.from(
            new Set(
              prev.map((kw) =>
                translateKeywordBetweenLanguages(kw, business.category, lang, nextLang)
              )
            )
          )
        );
      } else {
        setSelectedTopics((prev) =>
          prev.map((label) => {
            const match = TOPICS.find((item) => item.en === label || item.hi === label);
            return match ? match[nextLang] : label;
          })
        );
      }
      setLangState(nextLang);
      try {
        localStorage.setItem(STORAGE_KEY_LANG, nextLang);
      } catch {
        // Ignore storage errors
      }
    },
    [business, lang]
  );

  // Sync page metadata
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `${activeBusinessName} · ${t.heroWord1} ${t.heroWord2} | ${activeBrandName}`;
  }, [lang, activeBusinessName, activeBrandName, t.heroWord1, t.heroWord2]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, []);

  const composedQuickText = useMemo(
    () => composeQuickReview(mood, selectedTopics, lang, rewordIndex, activeBusinessName),
    [mood, selectedTopics, lang, rewordIndex, activeBusinessName]
  );

  // Smooth typing reveal
  useEffect(() => {
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }

    if (!mood || !composedQuickText) {
      setDisplayedQuickText('');
      setIsTyping(false);
      return undefined;
    }

    if (reducedMotion) {
      setDisplayedQuickText(composedQuickText);
      setIsTyping(false);
      return undefined;
    }

    let cursor = 0;
    setDisplayedQuickText('');
    setIsTyping(true);

    function step() {
      cursor = Math.min(composedQuickText.length, cursor + 3);
      setDisplayedQuickText(composedQuickText.slice(0, cursor));
      if (cursor < composedQuickText.length) {
        typingTimerRef.current = setTimeout(step, 16);
      } else {
        setIsTyping(false);
        typingTimerRef.current = null;
      }
    }

    step();
    return () => {
      if (typingTimerRef.current) {
        clearTimeout(typingTimerRef.current);
        typingTimerRef.current = null;
      }
    };
  }, [composedQuickText, mood, reducedMotion]);

  const selectMood = useCallback((nextMood) => {
    setMood(nextMood);
    setRewordIndex(0);
    setQuickError('');
  }, []);

  const toggleTopic = useCallback(
    (topicLabel) => {
      if (!mood) return;
      setSelectedTopics((prev) =>
        prev.includes(topicLabel)
          ? prev.filter((item) => item !== topicLabel)
          : [...prev, topicLabel]
      );
    },
    [mood]
  );

  const reword = useCallback(() => {
    if (!mood) return;
    setRewordIndex((n) => n + 1);
    setRewordRotation((deg) => deg + 180);
  }, [mood]);

  const appendStarterPhrase = useCallback((phrase) => {
    setWriteText((prev) => {
      const needsSpace = prev.length > 0 && !/\s$/.test(prev);
      return (prev + (needsSpace ? ' ' : '') + phrase).slice(0, 500);
    });
  }, []);

  const qualityInfo = useMemo(() => {
    const trimmedLen = writeText.trim().length;
    const ready = writeRating >= 1 && trimmedLen >= 10;

    if (trimmedLen === 0 && writeRating === 0) {
      return {
        pct: 0,
        color: PALETTE.sand,
        message: t.qualityPrompts.needBoth,
        isReady: false,
      };
    }
    if (trimmedLen < 10) {
      return {
        pct: Math.max(12, Math.round((trimmedLen / 10) * 30)),
        color: PALETTE.bad,
        message:
          writeRating === 0
            ? t.qualityPrompts.needBoth
            : t.qualityPrompts.needChars(10 - trimmedLen),
        isReady: false,
      };
    }
    if (writeRating === 0) {
      return {
        pct: 45,
        color: PALETTE.amber,
        message: t.qualityPrompts.needRating,
        isReady: false,
      };
    }
    if (trimmedLen < 40) {
      return {
        pct: 52,
        color: PALETTE.amber,
        message: t.qualityPrompts.brief,
        isReady: ready,
      };
    }
    if (trimmedLen < 100) {
      return {
        pct: 78,
        color: PALETTE.good,
        message: t.qualityPrompts.helpful,
        isReady: ready,
      };
    }
    return {
      pct: 100,
      color: PALETTE.brand,
      message: t.qualityPrompts.detailed,
      isReady: ready,
    };
  }, [writeText, writeRating, t]);

  const polishWriteWithAi = useCallback(async () => {
    if (!business?.slug || !aiAvailable) return;
    const trimmed = writeText.trim();
    if (trimmed.length < 10 || polishing) return;
    setPolishing(true);
    try {
      const res = await api.generateReview({
        slug: business.slug,
        experience: trimmed,
        selectedKeywords: selectedTopics,
        style: 'natural',
        language: lang,
      });
      if (res.review) {
        setWriteText(res.review.slice(0, 500));
        showToast(t.toasts.aiPolished);
      }
    } catch {
      showToast(t.aiPolishError, 'error');
    } finally {
      setPolishing(false);
    }
  }, [aiAvailable, business?.slug, lang, polishing, selectedTopics, showToast, t.aiPolishError, t.toasts.aiPolished, writeText]);

  const fireCelebrationConfetti = useCallback(() => {
    if (reducedMotion) return;
    try {
      confetti({
        particleCount: 72,
        spread: 68,
        origin: { y: 0.62 },
        colors: CONFETTI_COLORS,
        disableForReducedMotion: true,
      });
    } catch {
      // Non-blocking confetti failure
    }
  }, [reducedMotion]);

  const submitReview = useCallback(
    async (finalText, starsCount) => {
      const ok = await copyTextSafe(finalText);
      setSubmittedReview(finalText);
      setCopiedOk(ok);
      setRedirectOpened(false);
      setIsSubmitted(true);

      showToast(ok ? t.toasts.reviewCopied : t.toasts.reviewSubmittedNoCopy, ok ? 'success' : 'error');

      if (starsCount >= 4) {
        fireCelebrationConfetti();
      }

      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
      if (activeGoogleReviewUrl) {
        redirectTimerRef.current = setTimeout(() => {
          window.open(activeGoogleReviewUrl, '_blank', 'noopener,noreferrer');
          setRedirectOpened(true);
          redirectTimerRef.current = null;
        }, 1400);
      }
    },
    [activeGoogleReviewUrl, fireCelebrationConfetti, showToast, t]
  );

  const submitQuickReview = useCallback(() => {
    if (!mood) {
      setQuickError(t.quickError);
      return;
    }
    setQuickError('');
    submitReview(composedQuickText, getMoodStarCount(mood));
  }, [composedQuickText, mood, submitReview, t.quickError]);

  const submitWriteReview = useCallback(() => {
    const trimmed = writeText.trim();
    if (writeRating < 1 || trimmed.length < 10) return;
    submitReview(trimmed, writeRating);
  }, [submitReview, writeRating, writeText]);

  const copyAgain = useCallback(async () => {
    if (!submittedReview) return false;
    const ok = await copyTextSafe(submittedReview);
    showToast(ok ? t.toasts.copiedAgain : t.toasts.reviewSubmittedNoCopy, ok ? 'success' : 'error');
    return ok;
  }, [showToast, submittedReview, t.toasts]);

  const startOver = useCallback(() => {
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
    setIsSubmitted(false);
    setSubmittedReview('');
    setRedirectOpened(false);
    setMood(null);
    setSelectedTopics([]);
    setRewordIndex(0);
    setQuickError('');
    setWriteRating(0);
    setWriteText('');
  }, []);

  // Upload Profile Logo (400x400) or Header Cover Banner (1000x320)
  const uploadPhotoFile = useCallback(
    async (file, kind = 'profile') => {
      if (!allowPhotoUpload || !file) return;
      if (!file.type.startsWith('image/')) {
        showToast(t.toasts.photoInvalid, 'error');
        return;
      }

      try {
        const dataUrl =
          kind === 'header'
            ? await cropImageFileToDataUrl(file, 1000, 320, 0.82)
            : await cropImageFileToDataUrl(file, 400, 400, 0.85);

        if (business) {
          if (kind === 'header') {
            setHeaderLoadFailed(false);
            setSavedHeaderOverride(dataUrl);
            await api.updateBusiness(business.id, { headerPhotoUrl: dataUrl });
            showToast(t.toasts.headerSaved);
          } else {
            setProfileLoadFailed(false);
            setSavedProfileOverride(dataUrl);
            await api.updateBusiness(business.id, { profilePhotoUrl: dataUrl });
            showToast(t.toasts.photoSaved);
          }
          return;
        }

        if (kind === 'header') {
          setHeaderLoadFailed(false);
          setLocalHeaderPhoto(dataUrl);
          try {
            localStorage.setItem(STORAGE_KEY_HEADER_PHOTO, dataUrl);
          } catch {
            // Ignore quota errors
          }
          showToast(t.toasts.headerSaved);
        } else {
          setProfileLoadFailed(false);
          setLocalProfilePhoto(dataUrl);
          try {
            localStorage.setItem(STORAGE_KEY_PHOTO, dataUrl);
          } catch {
            // Ignore quota errors
          }
          showToast(t.toasts.photoSaved);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : t.toasts.photoInvalid, 'error');
      }
    },
    [allowPhotoUpload, business, showToast, t.toasts]
  );

  const resetProfilePhoto = useCallback(async () => {
    if (!allowPhotoUpload) return;
    if (business) {
      setSavedProfileOverride('');
      setProfileLoadFailed(false);
      await api.updateBusiness(business.id, { profilePhotoUrl: '' });
      showToast(t.toasts.photoRemoved);
      return;
    }
    setLocalProfilePhoto('');
    setProfileLoadFailed(false);
    try {
      localStorage.removeItem(STORAGE_KEY_PHOTO);
    } catch {
      // Ignore
    }
    showToast(t.toasts.photoRemoved);
  }, [allowPhotoUpload, business, showToast, t.toasts.photoRemoved]);

  const resetHeaderPhoto = useCallback(async () => {
    if (!allowPhotoUpload) return;
    if (business) {
      setSavedHeaderOverride('');
      setHeaderLoadFailed(false);
      await api.updateBusiness(business.id, { headerPhotoUrl: '' });
      showToast(t.toasts.headerRemoved);
      return;
    }
    setLocalHeaderPhoto('');
    setHeaderLoadFailed(false);
    try {
      localStorage.removeItem(STORAGE_KEY_HEADER_PHOTO);
    } catch {
      // Ignore
    }
    showToast(t.toasts.headerRemoved);
  }, [allowPhotoUpload, business, showToast, t.toasts.headerRemoved]);

  const effectivePhotoUrl = useMemo(() => {
    if (profileLoadFailed) return '';
    if (business) {
      return savedProfileOverride !== null
        ? savedProfileOverride
        : business.profilePhotoUrl || '';
    }
    return localProfilePhoto || (CONFIG.profilePhoto ? CONFIG.profilePhoto.trim() : '');
  }, [business, localProfilePhoto, profileLoadFailed, savedProfileOverride]);

  const effectiveHeaderPhotoUrl = useMemo(() => {
    if (headerLoadFailed) return '';
    if (business) {
      return savedHeaderOverride !== null ? savedHeaderOverride : business.headerPhotoUrl || '';
    }
    return localHeaderPhoto || (CONFIG.headerPhoto ? CONFIG.headerPhoto.trim() : '');
  }, [business, headerLoadFailed, localHeaderPhoto, savedHeaderOverride]);

  const activeStars = useMemo(() => {
    if (tab === 'quick') return getMoodStarCount(mood);
    return writeRating;
  }, [mood, tab, writeRating]);

  const activeMoodAttr = useMemo(() => {
    if (tab === 'quick') return mood || 'good';
    if (writeRating > 0) {
      return writeRating >= 4 ? 'good' : writeRating === 3 ? 'average' : 'not_good';
    }
    return 'good';
  }, [mood, tab, writeRating]);

  const progress = useMemo(() => {
    let step = 1;
    if (isSubmitted) {
      step = 3;
    } else if (tab === 'quick') {
      step = mood ? 2 : 1;
    } else {
      step = qualityInfo.isReady ? 2 : 1;
    }
    const label = tab === 'quick' ? t.progressQuick[step] : t.progressWrite[step];
    return { step, label };
  }, [isSubmitted, mood, qualityInfo.isReady, t, tab]);

  return {
    lang,
    setLang,
    t,
    businessName: activeBusinessName,
    category: activeCategory,
    description: activeDescription,
    googleReviewUrl: activeGoogleReviewUrl,
    directionsUrl: activeDirectionsUrl,
    brandName: activeBrandName,
    tagline: activeTagline,
    connectLinks: business ? business.connectLinks : null,
    aiAvailable,
    polishing,
    polishWriteWithAi,
    allowPhotoUpload,
    tab,
    setTab,
    mood,
    selectMood,
    topicOptions,
    selectedTopics,
    toggleTopic,
    reword,
    rewordRotation,
    quickError,
    composedQuickText,
    displayedQuickText,
    isTyping,
    writeRating,
    setWriteRating,
    writeText,
    setWriteText,
    appendStarterPhrase,
    qualityInfo,
    effectivePhotoUrl,
    effectiveHeaderPhotoUrl,
    hasCustomPhoto: Boolean(effectivePhotoUrl),
    hasCustomHeaderPhoto: Boolean(effectiveHeaderPhotoUrl),
    onPhotoLoadError: () => setProfileLoadFailed(true),
    onHeaderLoadError: () => setHeaderLoadFailed(true),
    uploadProfilePhoto: (file) => uploadPhotoFile(file, 'profile'),
    uploadHeaderPhoto: (file) => uploadPhotoFile(file, 'header'),
    resetProfilePhoto,
    resetHeaderPhoto,
    isSubmitted,
    submittedReview,
    copiedOk,
    redirectOpened,
    submitQuickReview,
    submitWriteReview,
    copyAgain,
    startOver,
    progress,
    activeStars,
    activeMoodAttr,
    toast,
  };
}
