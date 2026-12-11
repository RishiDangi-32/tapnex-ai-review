import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { PALETTE } from '../config.js';
import { getMoodStarCount } from '../hooks/useReviewComposer.js';
import {
  SPRING_POP,
  SPRING_SNAPPY,
  getPreviewExpandVariants,
  getPreviewTextCrossfadeVariants,
  useCanHover,
} from '../motion.js';

export function ReviewPreview({
  t,
  mood,
  composedText,
  rewordRotation,
  onReword,
}) {
  const reduced = Boolean(useReducedMotion());
  const canHover = useCanHover();
  const [displayedText, setDisplayedText] = useState(() =>
    reduced && mood ? composedText : ''
  );
  const [isTyping, setIsTyping] = useState(false);
  const typingTimerRef = useRef(null);

  useEffect(() => {
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }

    if (!mood || !composedText) {
      setDisplayedText('');
      setIsTyping(false);
      return undefined;
    }

    if (reduced) {
      setDisplayedText(composedText);
      setIsTyping(false);
      return undefined;
    }

    let cursor = 0;
    setDisplayedText('');
    setIsTyping(true);

    function step() {
      cursor = Math.min(composedText.length, cursor + 3);
      setDisplayedText(composedText.slice(0, cursor));
      if (cursor < composedText.length) {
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
  }, [composedText, mood, reduced]);

  const starsCount = getMoodStarCount(mood);
  const starColor =
    mood === 'good'
      ? PALETTE.good
      : mood === 'average'
        ? PALETTE.amber
        : PALETTE.bad;

  return (
    <div className="vr-section-block">
      <AnimatePresence mode="wait" initial={false}>
        {!mood ? (
          <motion.div
            key="preview-locked"
            className="vr-preview-shell"
            variants={getPreviewExpandVariants(reduced)}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <div className="vr-preview-box">
              <div className="vr-preview-head">
                <div className="vr-preview-stars" aria-label="Rating preview">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <svg key={i} width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="M12 2L14.9 8.6L22 9.3L16.6 14L18.2 21L12 17.3L5.8 21L7.4 14L2 9.3L9.1 8.6L12 2Z"
                        fill={PALETTE.sand}
                      />
                    </svg>
                  ))}
                </div>
                <button type="button" className="vr-reword-btn" disabled>
                  <span>{t.reword}</span>
                </button>
              </div>
              <p className="vr-preview-text placeholder">{t.previewPlaceholder}</p>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="preview-active"
            className="vr-preview-shell"
            variants={getPreviewExpandVariants(reduced)}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <div className="vr-preview-box">
              <div className="vr-preview-head">
                <div className="vr-preview-stars" aria-label={`${starsCount} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((i, idx) => {
                    const isLit = i <= starsCount;
                    return (
                      <motion.svg
                        key={`${mood}-${i}`}
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        initial={reduced ? false : { scale: 0.6, opacity: 0.4 }}
                        animate={{ scale: isLit ? 1 : 0.9, opacity: 1 }}
                        transition={
                          reduced
                            ? { duration: 0.01 }
                            : { ...SPRING_POP, delay: idx * 0.05 }
                        }
                      >
                        <path
                          d="M12 2L14.9 8.6L22 9.3L16.6 14L18.2 21L12 17.3L5.8 21L7.4 14L2 9.3L9.1 8.6L12 2Z"
                          fill={isLit ? starColor : PALETTE.sand}
                        />
                      </motion.svg>
                    );
                  })}
                </div>

                <motion.button
                  type="button"
                  className="vr-reword-btn"
                  onClick={onReword}
                  whileHover={canHover && !reduced ? { y: -1 } : undefined}
                  whileTap={!reduced ? { scale: 0.95 } : undefined}
                >
                  <motion.svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    animate={{ rotate: reduced ? 0 : rewordRotation }}
                    transition={reduced ? { duration: 0.01 } : SPRING_SNAPPY}
                  >
                    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                    <path d="M3 3v5h5" />
                    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                    <path d="M16 16h5v5" />
                  </motion.svg>
                  <span>{t.reword}</span>
                </motion.button>
              </div>

              <AnimatePresence mode="wait">
                <motion.p
                  key={composedText}
                  className="vr-preview-text"
                  variants={getPreviewTextCrossfadeVariants(reduced)}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
                  {displayedText}
                  {isTyping && !reduced && (
                    <motion.span
                      className="vr-typing-caret"
                      animate={{ opacity: [1, 0, 1] }}
                      transition={{ duration: 0.75, repeat: Infinity }}
                    />
                  )}
                </motion.p>
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
