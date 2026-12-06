import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { CONFIG } from '../config.js';
import {
  SPRING_POP,
  SUCCESS_STAGGER_CONTAINER,
  SUCCESS_STAGGER_ITEM,
  getSuccessViewVariants,
  useCanHover,
} from '../motion.js';

export function SuccessView({
  t,
  googleReviewUrl = CONFIG.googleReviewUrl,
  submittedReview,
  copiedOk,
  redirectOpened,
  onCopyAgain,
  onStartOver,
}) {
  const reduced = Boolean(useReducedMotion());
  const canHover = useCanHover();
  const [copiedFlash, setCopiedFlash] = useState(false);

  const handleCopyClick = async () => {
    await onCopyAgain();
    setCopiedFlash(true);
    setTimeout(() => setCopiedFlash(false), 1600);
  };

  return (
    <motion.div
      key="success-view"
      className="vr-thank-you-inner"
      variants={getSuccessViewVariants(reduced)}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      {/* Scaling Check Circle with pathLength=0->1 Tick Draw */}
      <motion.div
        className="vr-ty-badge"
        aria-hidden="true"
        initial={reduced ? false : { scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={reduced ? { duration: 0.01 } : SPRING_POP}
      >
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <motion.polyline
            points="20 6 9 17 4 12"
            initial={reduced ? false : { pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={
              reduced
                ? { duration: 0.01 }
                : { duration: 0.45, delay: 0.14, ease: [0.22, 1, 0.36, 1] }
            }
          />
        </svg>
      </motion.div>

      <h2 className="vr-ty-title">{t.tyTitle}</h2>
      <p className="vr-ty-sub">{copiedOk ? t.tySub : t.tySubNoClipboard}</p>

      <div className="vr-ty-redirect-pill">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
        <span>{redirectOpened ? t.tyOpened : t.tyOpening}</span>
      </div>

      <motion.div
        className="vr-ty-copied-box"
        initial={reduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduced ? { duration: 0.01 } : { duration: 0.3, delay: 0.16 }}
      >
        <div className="vr-ty-copied-label">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>{t.tyBadge}</span>
        </div>
        <p className="vr-ty-copied-text">{submittedReview}</p>
      </motion.div>

      <motion.div
        className="vr-ty-actions"
        variants={reduced ? undefined : SUCCESS_STAGGER_CONTAINER}
        initial={reduced ? false : 'hidden'}
        animate={reduced ? undefined : 'visible'}
      >
        <motion.button
          type="button"
          className="vr-btn-secondary"
          onClick={handleCopyClick}
          variants={reduced ? undefined : SUCCESS_STAGGER_ITEM}
          whileHover={canHover && !reduced ? { y: -1 } : undefined}
          whileTap={!reduced ? { scale: 0.97 } : undefined}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
          </svg>
          <span>{copiedFlash ? t.copiedBtnFlash : t.copyAgain}</span>
        </motion.button>

        <motion.a
          href={googleReviewUrl || '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="vr-btn-google"
          variants={reduced ? undefined : SUCCESS_STAGGER_ITEM}
          whileHover={canHover && !reduced ? { y: -1 } : undefined}
          whileTap={!reduced ? { scale: 0.97 } : undefined}
        >
          <span>{t.openGoogle}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 3h6v6" />
            <path d="M10 14 21 3" />
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
          </svg>
        </motion.a>
      </motion.div>

      <button type="button" className="vr-start-over-btn" onClick={onStartOver}>
        {t.startOver}
      </button>
    </motion.div>
  );
}
