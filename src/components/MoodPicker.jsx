import { motion, useReducedMotion } from 'framer-motion';
import { MOOD_EMOJI_POP, MOOD_GLOW_ID, SPRING_POP, SPRING_SNAPPY, useCanHover } from '../motion.js';

const MOOD_ITEMS = [
  { id: 'good', emoji: '😍' },
  { id: 'average', emoji: '🙂' },
  { id: 'not_good', emoji: '😕' },
];

export function MoodPicker({ t, mood, onSelectMood }) {
  const reduced = Boolean(useReducedMotion());
  const canHover = useCanHover();

  return (
    <div className="vr-section-block">
      <p className="vr-block-title" id="quick-mood-title">{t.quickMoodTitle}</p>
      <p className="vr-block-hint">{t.quickMoodHint}</p>

      <div className="vr-mood-grid" role="radiogroup" aria-labelledby="quick-mood-title">
        {MOOD_ITEMS.map((item) => {
          const isSelected = mood === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              className="vr-mood-btn"
              data-mood={item.id}
              role="radio"
              aria-pressed={isSelected}
              aria-checked={isSelected}
              onClick={() => onSelectMood(item.id)}
              whileHover={canHover && !reduced ? { y: -4 } : undefined}
              whileTap={!reduced ? { scale: 0.95 } : undefined}
              animate={isSelected && !reduced ? { scale: [1, 1.03, 1] } : { scale: 1 }}
              transition={reduced ? { duration: 0.01 } : SPRING_POP}
            >
              {isSelected && (
                <motion.div
                  layoutId={MOOD_GLOW_ID}
                  className="vr-mood-glow"
                  data-mood={item.id}
                  transition={reduced ? { duration: 0.01 } : SPRING_SNAPPY}
                />
              )}

              <div className="vr-mood-content">
                <motion.span
                  className="vr-mood-emoji"
                  aria-hidden="true"
                  animate={
                    isSelected && !reduced
                      ? MOOD_EMOJI_POP
                      : { scale: 1, rotate: 0 }
                  }
                >
                  {item.emoji}
                </motion.span>
                <span className="vr-mood-label">{t.moods[item.id]}</span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
