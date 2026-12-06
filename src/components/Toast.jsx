import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { getToastVariants } from '../motion.js';

export function Toast({ toast }) {
  const reduced = Boolean(useReducedMotion());

  return (
    <div className="vr-toast-portal" aria-live="polite" aria-atomic="true">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            className="vr-toast"
            data-tone={toast.tone}
            variants={getToastVariants(reduced)}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <span className="vr-toast-dot" aria-hidden="true" />
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
