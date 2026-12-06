import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  getChipItemVariants,
  getChipsContainerVariants,
  getTickVariants,
  useCanHover,
} from '../motion.js';

export function TopicChips({ t, mood, topics = [], selectedTopics, onToggleTopic }) {
  const reduced = Boolean(useReducedMotion());
  const canHover = useCanHover();
  const unlocked = Boolean(mood);

  if (!topics || topics.length === 0) {
    return null;
  }

  return (
    <div className="vr-section-block">
      <p className="vr-block-title" id="quick-topics-title">{t.quickTopicsTitle}</p>
      <p className="vr-block-hint">
        {unlocked ? t.quickTopicsHintUnlocked : t.quickTopicsHintLocked}
      </p>

      <motion.div
        className="vr-chips-wrap"
        role="group"
        aria-labelledby="quick-topics-title"
        variants={getChipsContainerVariants(reduced)}
        initial="locked"
        animate={unlocked ? 'unlocked' : 'locked'}
      >
        {topics.map((topicLabel) => {
          const isSelected = selectedTopics.includes(topicLabel);
          return (
            <motion.button
              key={topicLabel}
              type="button"
              layout={!reduced}
              disabled={!unlocked}
              className="vr-topic-chip"
              aria-pressed={isSelected}
              onClick={() => onToggleTopic(topicLabel)}
              variants={getChipItemVariants(reduced)}
              whileHover={canHover && unlocked && !reduced ? { y: -1 } : undefined}
              whileTap={unlocked && !reduced ? { scale: 0.94 } : undefined}
            >
              <AnimatePresence initial={false}>
                {isSelected && (
                  <motion.span
                    key="tick"
                    className="vr-chip-tick"
                    aria-hidden="true"
                    variants={getTickVariants(reduced)}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </motion.span>
                )}
              </AnimatePresence>
              <span>{topicLabel}</span>
            </motion.button>
          );
        })}
      </motion.div>
    </div>
  );
}
