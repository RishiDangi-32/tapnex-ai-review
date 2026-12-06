import { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import { PALETTE } from '../config.js';
import {
  CTA_SHIMMER_ANIMATE,
  CTA_SHIMMER_TRANSITION,
  SPRING_POP,
  SPRING_SNAPPY,
  useCanHover,
} from '../motion.js';

export function WriteTab({
  t,
  rating,
  onRate,
  text,
  onChangeText,
  onAppendStarter,
  qualityInfo,
  aiAvailable = false,
  polishing = false,
  onPolishWithAi,
  onSubmit,
}) {
  const reduced = Boolean(useReducedMotion());
  const canHover = useCanHover();
  const textareaRef = useRef(null);

  const counterControls = useAnimationControls();
  const ctaControls = useAnimationControls();
  const prevLenRef = useRef(text.length);
  const prevReadyRef = useRef(qualityInfo.isReady);

  useEffect(() => {
    if (!reduced && text.length !== prevLenRef.current) {
      counterControls.start({
        scale: [1, 1.15, 1],
        transition: { duration: 0.18 },
      });
    }
    prevLenRef.current = text.length;
  }, [counterControls, reduced, text.length]);

  useEffect(() => {
    if (!reduced && !prevReadyRef.current && qualityInfo.isReady) {
      ctaControls.start({
        scale: [1, 1.022, 1],
        transition: SPRING_POP,
      });
    }
    prevReadyRef.current = qualityInfo.isReady;
  }, [ctaControls, qualityInfo.isReady, reduced]);

  return (
    <div>
      {/* 5 Tappable Stars with Label */}
      <div className="vr-section-block">
        <p className="vr-block-title" id="write-rating-title">{t.writeRatingTitle}</p>
        <div className="vr-star-rating-box">
          <div className="vr-stars-row" role="radiogroup" aria-labelledby="write-rating-title">
            {[1, 2, 3, 4, 5].map((starNum, idx) => {
              const lit = starNum <= rating;
              const isSelectedStar = starNum === rating;
              return (
                <motion.button
                  key={starNum}
                  type="button"
                  role="radio"
                  aria-checked={isSelectedStar}
                  aria-label={`${starNum} star`}
                  className={`vr-star-tap-btn${lit ? ' lit' : ''}`}
                  onClick={() => onRate(starNum)}
                  initial={reduced ? false : { opacity: 0, y: 6 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    scale: isSelectedStar && !reduced ? [1, 1.16, 1] : 1,
                  }}
                  transition={
                    reduced
                      ? { duration: 0.01 }
                      : { ...SPRING_POP, delay: idx * 0.03 }
                  }
                  whileHover={canHover && !reduced ? { scale: 1.12, rotate: -6 } : undefined}
                  whileTap={!reduced ? { scale: 0.92 } : undefined}
                >
                  {isSelectedStar && !reduced && (
                    <motion.span
                      key={`sparkle-${rating}`}
                      className="vr-star-sparkle"
                      aria-hidden="true"
                      initial={{ scale: 0.8, opacity: 0.9 }}
                      animate={{ scale: 1.35, opacity: 0 }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                    />
                  )}
                  <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M12 2L14.9 8.6L22 9.3L16.6 14L18.2 21L12 17.3L5.8 21L7.4 14L2 9.3L9.1 8.6L12 2Z"
                      fill={lit ? PALETTE.amber : PALETTE.white}
                      stroke={lit ? PALETTE.ochre : PALETTE.brand}
                      strokeWidth="1.6"
                    />
                  </svg>
                </motion.button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.span
              key={rating > 0 ? `label-${rating}` : 'label-prompt'}
              className="vr-star-caption"
              initial={{ opacity: 0, y: reduced ? 0 : 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduced ? 0 : -4 }}
              transition={{ duration: reduced ? 0.01 : 0.16 }}
            >
              {rating > 0 ? t.starLabels[rating] : t.starPrompt}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>

      {/* Starter-Phrase Chips */}
      <div className="vr-section-block">
        <p className="vr-block-title">{t.writeStartersTitle}</p>
        <p className="vr-block-hint">{t.writeStartersHint}</p>
        <div className="vr-chips-wrap">
          {t.starters.map((phrase, idx) => (
            <motion.button
              key={idx}
              type="button"
              className="vr-starter-chip"
              onClick={() => {
                onAppendStarter(phrase);
                textareaRef.current?.focus();
              }}
              whileHover={canHover && !reduced ? { y: -1 } : undefined}
              whileTap={!reduced ? { scale: 0.95 } : undefined}
            >
              + {phrase.trim()}
            </motion.button>
          ))}
        </div>
      </div>

      {/* Textarea, 500-char Counter & Animated Quality Meter */}
      <div className="vr-section-block">
        <label className="vr-block-title" htmlFor="vr-write-textarea" style={{ display: 'block', marginBottom: 8 }}>
          {t.writeLabel}
        </label>
        <textarea
          ref={textareaRef}
          id="vr-write-textarea"
          className="vr-review-textarea"
          maxLength={500}
          value={text}
          onChange={(e) => onChangeText(e.target.value)}
          placeholder={t.writePlaceholder}
        />

        <div className="vr-textarea-footer">
          <div className="vr-quality-meter">
            <span>{qualityInfo.message}</span>
            <div className="vr-quality-bar-track" aria-hidden="true">
              <motion.div
                className="vr-quality-bar-fill"
                animate={{
                  width: `${qualityInfo.pct}%`,
                  backgroundColor: qualityInfo.color,
                }}
                transition={reduced ? { duration: 0.01 } : SPRING_SNAPPY}
              />
            </div>
          </div>

          <motion.span className="vr-char-counter" animate={counterControls}>
            {text.length} / 500
          </motion.span>
        </div>

        {aiAvailable && text.trim().length >= 10 && onPolishWithAi && (
          <motion.button
            type="button"
            className="vr-polish-btn"
            disabled={polishing}
            onClick={onPolishWithAi}
            whileHover={canHover && !reduced ? { y: -1 } : undefined}
            whileTap={!reduced ? { scale: 0.97 } : undefined}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
            </svg>
            <span>{polishing ? t.polishingWithAi : t.polishWithAi}</span>
          </motion.button>
        )}
      </div>

      {/* Sticky Mobile CTA Dock / Desktop Inline CTA */}
      <div className="vr-cta-dock">
        <motion.button
          type="button"
          className="vr-cta-btn"
          disabled={!qualityInfo.isReady}
          onClick={onSubmit}
          animate={ctaControls}
          whileHover={canHover && qualityInfo.isReady && !reduced ? 'hover' : undefined}
          whileTap={qualityInfo.isReady && !reduced ? { scale: 0.985 } : undefined}
          variants={{
            hover: { y: -2 },
          }}
        >
          {qualityInfo.isReady && !reduced && (
            <motion.span
              className="vr-cta-shimmer"
              aria-hidden="true"
              animate={CTA_SHIMMER_ANIMATE}
              transition={CTA_SHIMMER_TRANSITION}
            />
          )}
          <span>{t.writeCta}</span>
          <motion.svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            variants={{
              hover: { x: 4 },
            }}
            transition={SPRING_SNAPPY}
          >
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </motion.svg>
        </motion.button>
      </div>
    </div>
  );
}
