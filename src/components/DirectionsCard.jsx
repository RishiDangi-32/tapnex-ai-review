import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { getScrollRevealProps, useCanHover } from '../motion.js';

export function DirectionsCard({ lang, t, directionsUrl }) {
  const reduced = Boolean(useReducedMotion());
  const canHover = useCanHover();

  if (!directionsUrl || !directionsUrl.trim()) {
    return null;
  }

  return (
    <motion.div className="vr-card vr-directions-card" {...getScrollRevealProps(reduced)}>
      <AnimatePresence mode="wait">
        <motion.div
          key={lang}
          className="vr-directions-head"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.01 : 0.16 }}
        >
          <div className="vr-directions-pin" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
              <circle cx="12" cy="10" r="3" />
            </svg>
          </div>
          <div style={{ minWidth: 0 }}>
            <h3 className="vr-connect-title">{t.directionsTitle}</h3>
            <p className="vr-connect-sub" style={{ marginBottom: 0 }}>{t.directionsSub}</p>
          </div>
        </motion.div>
      </AnimatePresence>

      <motion.a
        href={directionsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="vr-directions-btn"
        whileHover={canHover && !reduced ? { y: -2 } : undefined}
        whileTap={!reduced ? { scale: 0.98 } : undefined}
      >
        <span className="vr-directions-btn-left">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polygon points="3 11 22 2 13 21 11 13 3 11" />
          </svg>
          <span>{t.directionsBtn}</span>
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 17 17 7" />
          <path d="M7 7h10v10" />
        </svg>
      </motion.a>
    </motion.div>
  );
}
