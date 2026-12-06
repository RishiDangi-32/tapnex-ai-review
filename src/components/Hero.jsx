import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { getHeroWordVariants, getHeroWordsContainerVariants } from '../motion.js';

export function Hero({ lang, t }) {
  const reduced = Boolean(useReducedMotion());
  const firstWords = t.heroWord1.split(' ');
  const wordVariants = getHeroWordVariants(reduced);

  return (
    <div className="vr-hero-copy">
      <AnimatePresence mode="wait">
        <motion.div
          key={lang}
          initial="hidden"
          animate="visible"
          exit={{ opacity: 0, transition: { duration: reduced ? 0.01 : 0.12 } }}
        >
          <motion.h1
            className="vr-hero-title"
            variants={getHeroWordsContainerVariants(reduced)}
          >
            {firstWords.map((word, idx) => (
              <motion.span key={`${word}-${idx}`} className="vr-hero-word" variants={wordVariants}>
                {word}
              </motion.span>
            ))}
            <motion.span className="vr-hero-word vr-hero-gradient-word" variants={wordVariants}>
              {t.heroWord2}
            </motion.span>
          </motion.h1>

          <motion.p
            className="vr-hero-subtitle"
            initial={{ opacity: 0, y: reduced ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0.01 : 0.25, delay: reduced ? 0 : 0.14 }}
          >
            {t.heroSub}
          </motion.p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
