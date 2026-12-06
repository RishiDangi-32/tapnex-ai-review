import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { LANG_PILL_ID, PHOTO_FADE_VARIANTS, SPRING_SNAPPY, getHeaderVariants } from '../motion.js';

export function Header({
  businessName,
  brandName = 'TAPNEXX',
  lang,
  onLangChange,
  photoUrl,
  onPhotoError,
}) {
  const reduced = Boolean(useReducedMotion());
  const initial = ((businessName || 'B').trim().charAt(0) || 'B').toUpperCase();

  return (
    <motion.header className="vr-header" variants={getHeaderVariants(reduced)}>
      <div className="vr-header-inner">
        <div className="vr-brand-lockup">
          <svg width="32" height="32" viewBox="0 0 36 36" fill="none" aria-hidden="true">
            <rect width="36" height="36" rx="10" fill="#005f73" />
            <path d="M10 12.5H20M15 12.5V24.5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M22 15C24.5 16.8 24.5 21.2 22 23" stroke="#94d2bd" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M25.5 12.5C29 15.8 29 22.2 25.5 25.5" stroke="#ee9b00" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
          <span className="vr-brand-wordmark">{brandName}</span>
        </div>

        <div className="vr-header-right">
          <div className="vr-header-biz-pill">
            <div className="vr-mini-avatar" aria-hidden="true">
              <AnimatePresence mode="wait">
                {photoUrl ? (
                  <motion.img
                    key={`mini-${photoUrl.slice(0, 32)}-${photoUrl.length}`}
                    src={photoUrl}
                    alt={businessName}
                    onError={onPhotoError}
                    variants={PHOTO_FADE_VARIANTS}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                  />
                ) : (
                  <motion.span
                    key={`mini-initial-${initial}`}
                    variants={PHOTO_FADE_VARIANTS}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                  >
                    {initial}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            <span className="vr-header-biz-name">{businessName}</span>
          </div>

          <div className="vr-lang-toggle" role="group" aria-label="Language">
            {['en', 'hi'].map((code) => {
              const active = lang === code;
              return (
                <button
                  key={code}
                  type="button"
                  className="vr-lang-btn"
                  aria-pressed={active}
                  onClick={() => onLangChange(code)}
                >
                  {active && (
                    <motion.span
                      layoutId={LANG_PILL_ID}
                      className="vr-lang-pill-bg"
                      transition={reduced ? { duration: 0.01 } : SPRING_SNAPPY}
                    />
                  )}
                  <span>{code === 'en' ? 'EN' : 'हिंदी'}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </motion.header>
  );
}
