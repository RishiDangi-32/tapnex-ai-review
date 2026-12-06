import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { getActiveCustomerConnectLinks } from '../../shared/connectLinks';
import { CONFIG } from '../config.js';
import { getScrollRevealProps, useCanHover } from '../motion.js';
import { ConnectLinkIcon } from './ConnectWithUsSection';

function formatInstagramHandle(url) {
  try {
    const parsed = new URL(url);
    const seg = parsed.pathname.split('/').filter(Boolean)[0];
    if (seg) return `@${seg.replace(/^@/, '')}`;
  } catch {
    // Ignore malformed URLs
  }
  return `@${CONFIG.businessName.toLowerCase().replace(/\s+/g, '')}`;
}

export function ConnectCard({ lang, t, businessName, connectLinks = null }) {
  const reduced = Boolean(useReducedMotion());
  const canHover = useCanHover();

  // If a DB business object is active, show only its enabled non-map links
  // (googleMaps is rendered prominently inside DirectionsCard).
  // Standalone showcase (/vashtramm) shows CONFIG.instagramUrl cleanly.
  const isDynamicBusiness = connectLinks !== null;
  const activeDynamicLinks = isDynamicBusiness
    ? getActiveCustomerConnectLinks(connectLinks).filter(
        (item) => item.standardKey !== 'googleMaps'
      )
    : [];

  if (isDynamicBusiness && activeDynamicLinks.length === 0) {
    return null;
  }

  return (
    <motion.div className="vr-card vr-connect-card" {...getScrollRevealProps(reduced)}>
      <AnimatePresence mode="wait">
        <motion.div
          key={lang}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.01 : 0.16 }}
        >
          <h3 className="vr-connect-title">{t.connectTitle}</h3>
          <p className="vr-connect-sub">{t.connectSub}</p>
        </motion.div>
      </AnimatePresence>

      <div className="vr-connect-list">
        {isDynamicBusiness ? (
          activeDynamicLinks.map((item) => {
            const displayLabel =
              lang === 'hi' && item.labelHi ? item.labelHi : item.label;
            return (
              <motion.a
                key={item.id}
                href={item.href}
                target={item.external ? '_blank' : undefined}
                rel={item.external ? 'noopener noreferrer' : undefined}
                className="vr-connect-link"
                whileHover={canHover && !reduced ? { y: -2 } : undefined}
                whileTap={!reduced ? { scale: 0.98 } : undefined}
              >
                <div className="vr-connect-link-left">
                  <div
                    className="vr-connect-icon-box"
                    data-key={item.standardKey || 'custom'}
                    aria-hidden="true"
                  >
                    <ConnectLinkIcon
                      standardKey={item.standardKey}
                      customIcon={item.customIcon}
                      className="w-4 h-4"
                    />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <span className="vr-connect-link-label">{displayLabel}</span>
                    <span className="vr-connect-link-handle">{businessName}</span>
                  </div>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M7 17 17 7" />
                  <path d="M7 7h10v10" />
                </svg>
              </motion.a>
            );
          })
        ) : (
          <motion.a
            href={CONFIG.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="vr-connect-link"
            whileHover={canHover && !reduced ? { y: -2 } : undefined}
            whileTap={!reduced ? { scale: 0.98 } : undefined}
          >
            <div className="vr-connect-link-left">
              <div className="vr-ig-badge" aria-hidden="true">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </div>
              <div style={{ minWidth: 0 }}>
                <span className="vr-connect-link-label">{t.instagramLabel}</span>
                <span className="vr-connect-link-handle">{formatInstagramHandle(CONFIG.instagramUrl)}</span>
              </div>
            </div>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M7 17 17 7" />
              <path d="M7 7h10v10" />
            </svg>
          </motion.a>
        )}
      </div>
    </motion.div>
  );
}
