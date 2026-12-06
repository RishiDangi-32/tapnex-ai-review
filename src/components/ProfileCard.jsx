import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CategoryBadgeIcon } from './StorefrontIllustration';
import {
  AVATAR_PULSE_RING,
  PHOTO_FADE_VARIANTS,
  getAvatarSpringVariants,
  getProfileSlideUpVariants,
  useCanHover,
} from '../motion.js';

export function ProfileCard({
  t,
  businessName,
  category,
  description = '',
  allowUpload = false,
  photoUrl,
  headerPhotoUrl,
  hasCustomPhoto,
  hasCustomHeaderPhoto,
  onUploadFile,
  onUploadHeaderFile,
  onResetPhoto,
  onResetHeaderPhoto,
  onPhotoError,
  onHeaderError,
}) {
  const reduced = Boolean(useReducedMotion());
  const canHover = useCanHover();
  const profileInputRef = useRef(null);
  const headerInputRef = useRef(null);
  const [dragZone, setDragZone] = useState(null); // 'profile' | 'header' | null

  const initial = ((businessName || 'B').trim().charAt(0) || 'B').toUpperCase();

  const openProfilePicker = () => {
    if (allowUpload && profileInputRef.current) {
      profileInputRef.current.click();
    }
  };

  const openHeaderPicker = () => {
    if (allowUpload && headerInputRef.current) {
      headerInputRef.current.click();
    }
  };

  const handleProfileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) onUploadFile(file);
    e.target.value = '';
  };

  const handleHeaderChange = (e) => {
    const file = e.target.files?.[0];
    if (file) onUploadHeaderFile(file);
    e.target.value = '';
  };

  const handleDropZone = (zone) => ({
    onDragEnter: (e) => {
      if (!allowUpload) return;
      e.preventDefault();
      e.stopPropagation();
      setDragZone(zone);
    },
    onDragOver: (e) => {
      if (!allowUpload) return;
      e.preventDefault();
      e.stopPropagation();
      if (dragZone !== zone) setDragZone(zone);
    },
    onDragLeave: (e) => {
      if (!allowUpload) return;
      e.preventDefault();
      e.stopPropagation();
      setDragZone((prev) => (prev === zone ? null : prev));
    },
    onDrop: (e) => {
      if (!allowUpload) return;
      e.preventDefault();
      e.stopPropagation();
      setDragZone(null);
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      if (zone === 'header') {
        onUploadHeaderFile(file);
      } else {
        onUploadFile(file);
      }
    },
  });

  return (
    <motion.div
      variants={getProfileSlideUpVariants(reduced)}
      className={`vr-card vr-profile-card${dragZone ? ' drag-over' : ''}`}
    >
      {/* Header Cover Banner ("Header Pic") + 10-Color Palette Strip */}
      <div className="vr-profile-cover" {...handleDropZone('header')}>
        <AnimatePresence mode="wait">
          {headerPhotoUrl && (
            <motion.img
              key={`header-${headerPhotoUrl.slice(0, 32)}-${headerPhotoUrl.length}`}
              src={headerPhotoUrl}
              alt={`${businessName} cover`}
              className="vr-header-photo-img"
              onError={onHeaderError}
              variants={PHOTO_FADE_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
            />
          )}
        </AnimatePresence>

        {headerPhotoUrl && <div className="vr-header-photo-scrim" aria-hidden="true" />}

        {allowUpload && (
          <div className="vr-header-upload-actions">
            <motion.button
              type="button"
              className="vr-header-upload-btn"
              onClick={openHeaderPicker}
              whileHover={canHover && !reduced ? { scale: 1.03 } : undefined}
              whileTap={!reduced ? { scale: 0.96 } : undefined}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                <circle cx="9" cy="9" r="2" />
                <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
              </svg>
              <span>{hasCustomHeaderPhoto ? t.changeHeaderPhoto : t.addHeaderPhoto}</span>
            </motion.button>

            {hasCustomHeaderPhoto && (
              <button
                type="button"
                className="vr-header-remove-btn"
                onClick={onResetHeaderPhoto}
                title={t.removeHeaderPhoto}
                aria-label={t.removeHeaderPhoto}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            )}

            <input
              ref={headerInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handleHeaderChange}
            />
          </div>
        )}

        <div className="vr-palette-strip" aria-hidden="true">
          <span /><span /><span /><span /><span />
          <span /><span /><span /><span /><span />
        </div>
      </div>

      {/* White Card Body & Overlapping 98px Avatar */}
      <div className="vr-profile-body" {...handleDropZone('profile')}>
        <div className="vr-avatar-row">
          <motion.div className="vr-avatar-stage" variants={getAvatarSpringVariants(reduced)}>
            <motion.div
              className="vr-avatar-ring"
              aria-hidden="true"
              animate={reduced ? undefined : AVATAR_PULSE_RING.animate}
              transition={reduced ? undefined : AVATAR_PULSE_RING.transition}
            />

            <motion.button
              type="button"
              onClick={openProfilePicker}
              disabled={!allowUpload}
              className={`vr-avatar-frame${allowUpload ? ' upload-enabled' : ''}`}
              aria-label={allowUpload ? t.uploadHint : businessName}
              whileHover={canHover && allowUpload && !reduced ? { scale: 1.06, rotate: 2 } : undefined}
              whileTap={allowUpload && !reduced ? { scale: 0.95 } : undefined}
            >
              <AnimatePresence mode="wait">
                {photoUrl ? (
                  <motion.span
                    key={`avatar-${photoUrl.slice(0, 32)}-${photoUrl.length}`}
                    className="vr-avatar-media"
                    variants={PHOTO_FADE_VARIANTS}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                  >
                    <img src={photoUrl} alt={businessName} onError={onPhotoError} />
                  </motion.span>
                ) : (
                  <motion.span
                    key={`avatar-initial-${initial}`}
                    className="vr-avatar-media"
                    variants={PHOTO_FADE_VARIANTS}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                  >
                    <span className="vr-avatar-initial">{initial}</span>
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>

            {allowUpload && (
              <>
                <motion.button
                  type="button"
                  className="vr-camera-btn"
                  onClick={openProfilePicker}
                  aria-label={t.uploadHint}
                  whileHover={canHover && !reduced ? { scale: 1.08 } : undefined}
                  whileTap={!reduced ? { scale: 0.92 } : undefined}
                >
                  <span className="vr-camera-badge">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                      <circle cx="12" cy="13" r="3" />
                    </svg>
                  </span>
                </motion.button>
                <input
                  ref={profileInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handleProfileChange}
                />
              </>
            )}
          </motion.div>

          {allowUpload && (
            <div className="vr-upload-hint-wrap">
              <p className="vr-upload-hint">{t.uploadHint}</p>
              {hasCustomPhoto && (
                <button type="button" className="vr-reset-photo-btn" onClick={onResetPhoto}>
                  {t.resetPhoto}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Name, Verified Tick, Category & Description strictly BELOW the cover line */}
        <div className="vr-profile-identity">
          <div className="vr-biz-name-row">
            <h2 className="vr-biz-name">{businessName}</h2>
            <span
              className="vr-verified-badge"
              title={t.verifiedTitle}
              aria-label={t.verifiedTitle}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </span>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={t.category}
              className="vr-biz-meta-row"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0.01 : 0.16 }}
            >
              <span className="vr-category-chip">
                <CategoryBadgeIcon category={category} className="w-3.5 h-3.5" />
                <span>{t.category}</span>
              </span>
              <span className="vr-tapnexx-tag">{t.partnerTag}</span>
            </motion.div>
          </AnimatePresence>

          {description && description.trim() && (
            <p className="vr-biz-description">{description.trim()}</p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
