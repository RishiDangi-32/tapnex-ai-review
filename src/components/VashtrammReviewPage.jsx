import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { navigate } from '../lib/router';
import { useReviewComposer } from '../hooks/useReviewComposer.js';
import { getPageContainerVariants } from '../motion.js';
import '../styles.css';
import { ConnectCard } from './ConnectCard.jsx';
import { DirectionsCard } from './DirectionsCard.jsx';
import { Header } from './Header.jsx';
import { Hero } from './Hero.jsx';
import { ProfileCard } from './ProfileCard.jsx';
import { ReviewCard } from './ReviewCard.jsx';
import { Storefront } from './Storefront.jsx';
import { Toast } from './Toast.jsx';

/**
 * @param {{
 *   business?: import('../../shared/constants').PublicBusinessData | null;
 *   isPreview?: boolean;
 * }} [props]
 */
export function VashtrammReviewPage({ business = null, isPreview = false } = {}) {
  const reduced = Boolean(useReducedMotion());
  const composer = useReviewComposer({ business, reducedMotion: reduced });
  const [isDesktop, setIsDesktop] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(min-width: 900px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 900px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className="vr-root"
        data-mood={composer.activeMoodAttr}
        variants={getPageContainerVariants(reduced)}
        initial="hidden"
        animate="visible"
      >
        <div className="vr-bg-blobs" aria-hidden="true">
          <div className="vr-blob vr-blob-1" />
          <div className="vr-blob vr-blob-2" />
          <div className="vr-blob vr-blob-3" />
        </div>

        {isPreview && business && (
          <div className="vr-preview-bar">
            <div className="vr-preview-bar-inner">
              <span>{composer.t.previewBanner}</span>
              <button
                type="button"
                className="vr-preview-back-btn"
                onClick={() => navigate(`/admin/businesses/${business.id}`)}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m12 19-7-7 7-7" />
                  <path d="M19 12H5" />
                </svg>
                <span>{composer.t.returnToDetails}</span>
              </button>
            </div>
          </div>
        )}

        <Header
          businessName={composer.businessName}
          brandName={composer.brandName}
          lang={composer.lang}
          onLangChange={composer.setLang}
          photoUrl={composer.effectivePhotoUrl}
          onPhotoError={composer.onPhotoLoadError}
        />

        <main className="vr-main-wrap">
          <div className="vr-page-grid">
            <section className="vr-area-intro">
              <ProfileCard
                t={composer.t}
                businessName={composer.businessName}
                category={composer.category}
                description={composer.description}
                allowUpload={composer.allowPhotoUpload}
                photoUrl={composer.effectivePhotoUrl}
                headerPhotoUrl={composer.effectiveHeaderPhotoUrl}
                hasCustomPhoto={composer.hasCustomPhoto}
                hasCustomHeaderPhoto={composer.hasCustomHeaderPhoto}
                onUploadFile={composer.uploadProfilePhoto}
                onUploadHeaderFile={composer.uploadHeaderPhoto}
                onResetPhoto={composer.resetProfilePhoto}
                onResetHeaderPhoto={composer.resetHeaderPhoto}
                onPhotoError={composer.onPhotoLoadError}
                onHeaderError={composer.onHeaderLoadError}
              />

              <Hero lang={composer.lang} t={composer.t} />

              {isDesktop && (
                <Storefront
                  activeStars={composer.activeStars}
                  category={composer.category}
                />
              )}
            </section>

            <ReviewCard composer={composer} isDesktop={isDesktop} />

            <section className="vr-area-connect">
              <DirectionsCard
                lang={composer.lang}
                t={composer.t}
                directionsUrl={composer.directionsUrl}
              />

              <ConnectCard
                lang={composer.lang}
                t={composer.t}
                businessName={composer.businessName}
                connectLinks={composer.connectLinks}
              />
            </section>
          </div>
        </main>

        <footer className="vr-footer">
          <AnimatePresence mode="wait">
            <motion.span
              key={composer.lang}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0.01 : 0.16 }}
            >
              {composer.t.footer}
            </motion.span>
          </AnimatePresence>
        </footer>

        <Toast toast={composer.toast} />
      </motion.div>
    </MotionConfig>
  );
}

export default VashtrammReviewPage;
