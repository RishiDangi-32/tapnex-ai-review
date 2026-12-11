import { useEffect, useState } from 'react';
import type { PublicBusinessData } from '../../shared/constants';
import { api, ApiError } from '../lib/api';
import { navigate } from '../lib/router';
import '../styles.css';
import { VashtrammReviewPage } from './VashtrammReviewPage.jsx';

interface CustomerReviewPageProps {
  slug: string;
  isPreview?: boolean;
}

export function CustomerReviewPage({ slug, isPreview = false }: CustomerReviewPageProps) {
  const [business, setBusiness] = useState<PublicBusinessData | null>(null);
  const [notFoundBrand, setNotFoundBrand] = useState({
    brandName: 'TAPNEXX',
    tagline: 'One Tap. Endless Possibilities.',
  });
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [retryCounter, setRetryCounter] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setLoadError('');

    api
      .getPublicBusiness(slug, isPreview, retryCounter > 0)
      .then((res) => {
        if (cancelled) return;
        setBusiness(res.business);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
          setNotFoundBrand({
            brandName: 'TAPNEXX',
            tagline: 'One Tap. Endless Possibilities.',
          });
        } else {
          setLoadError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load this review page. Please check your connection and try again.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, isPreview, retryCounter]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (notFound) {
      document.title = `Review Link Not Found · ${notFoundBrand.brandName}`;
    } else if (business) {
      document.title = `${business.name} · ${business.brandName}`;
    } else {
      document.title = notFoundBrand.brandName;
    }
  }, [business, notFound, notFoundBrand.brandName]);

  if (loading) {
    return (
      <div className="vr-root" data-mood="good">
        <div className="vr-bg-blobs" aria-hidden="true">
          <div className="vr-blob vr-blob-1" />
          <div className="vr-blob vr-blob-2" />
          <div className="vr-blob vr-blob-3" />
        </div>
        <header className="vr-header">
          <div className="vr-header-inner">
            <div className="vr-brand-lockup">
              <svg width="32" height="32" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                <rect width="36" height="36" rx="10" fill="#005f73" />
                <path d="M10 12.5H20M15 12.5V24.5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
                <path d="M22 15C24.5 16.8 24.5 21.2 22 23" stroke="#94d2bd" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M25.5 12.5C29 15.8 29 22.2 25.5 25.5" stroke="#ee9b00" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
              <span className="vr-brand-wordmark">{notFoundBrand.brandName}</span>
            </div>
          </div>
        </header>
        <main className="vr-status-main">
          <div className="vr-card vr-status-card" style={{ textAlign: 'left' }}>
            <div className="vr-skeleton-bar" style={{ height: 22, width: '58%', marginBottom: 14 }} />
            <div className="vr-skeleton-bar" style={{ height: 14, width: '82%', marginBottom: 24 }} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 20 }}>
              <div className="vr-skeleton-bar" style={{ height: 68, borderRadius: 14 }} />
              <div className="vr-skeleton-bar" style={{ height: 68, borderRadius: 14 }} />
              <div className="vr-skeleton-bar" style={{ height: 68, borderRadius: 14 }} />
            </div>
            <div className="vr-skeleton-bar" style={{ height: 50, width: '100%', borderRadius: 14 }} />
          </div>
        </main>
      </div>
    );
  }

  if (notFound || loadError || !business) {
    return (
      <div className="vr-root" data-mood="good">
        <div className="vr-bg-blobs" aria-hidden="true">
          <div className="vr-blob vr-blob-1" />
          <div className="vr-blob vr-blob-2" />
          <div className="vr-blob vr-blob-3" />
        </div>
        {isPreview && (
          <div className="vr-preview-bar">
            <div className="vr-preview-bar-inner">
              <span>Admin Preview</span>
              <button
                type="button"
                className="vr-preview-back-btn"
                onClick={() => navigate('/admin/businesses')}
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        )}
        <header className="vr-header">
          <div className="vr-header-inner">
            <div className="vr-brand-lockup">
              <svg width="32" height="32" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                <rect width="36" height="36" rx="10" fill="#005f73" />
                <path d="M10 12.5H20M15 12.5V24.5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
                <path d="M22 15C24.5 16.8 24.5 21.2 22 23" stroke="#94d2bd" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M25.5 12.5C29 15.8 29 22.2 25.5 25.5" stroke="#ee9b00" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
              <span className="vr-brand-wordmark">{notFoundBrand.brandName}</span>
            </div>
          </div>
        </header>
        <main className="vr-status-main">
          <div className="vr-card vr-status-card">
            <h1>{notFound ? 'Review Link Not Found' : 'Unable to Load Page'}</h1>
            <p>
              {notFound
                ? `This ${notFoundBrand.brandName} link is not associated with an active business. Please check the QR code or NFC card and try again.`
                : loadError}
            </p>
            {!notFound && (
              <div style={{ marginTop: 18 }}>
                <button
                  type="button"
                  className="vr-cta-btn"
                  onClick={() => setRetryCounter((n) => n + 1)}
                >
                  Try Again
                </button>
              </div>
            )}
          </div>
        </main>
        <footer className="vr-footer">
          {notFoundBrand.brandName} · {notFoundBrand.tagline}
        </footer>
      </div>
    );
  }

  if (!business.active) {
    return (
      <div className="vr-root" data-mood="good">
        <div className="vr-bg-blobs" aria-hidden="true">
          <div className="vr-blob vr-blob-1" />
          <div className="vr-blob vr-blob-2" />
          <div className="vr-blob vr-blob-3" />
        </div>
        {isPreview && (
          <div className="vr-preview-bar">
            <div className="vr-preview-bar-inner">
              <span>Admin Preview (Inactive Status)</span>
              <button
                type="button"
                className="vr-preview-back-btn"
                onClick={() => navigate(`/admin/businesses/${business.id}`)}
              >
                Return to Business Details
              </button>
            </div>
          </div>
        )}
        <header className="vr-header">
          <div className="vr-header-inner">
            <div className="vr-brand-lockup">
              <svg width="32" height="32" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                <rect width="36" height="36" rx="10" fill="#005f73" />
                <path d="M10 12.5H20M15 12.5V24.5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
                <path d="M22 15C24.5 16.8 24.5 21.2 22 23" stroke="#94d2bd" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M25.5 12.5C29 15.8 29 22.2 25.5 25.5" stroke="#ee9b00" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
              <span className="vr-brand-wordmark">{business.brandName}</span>
            </div>
          </div>
        </header>
        <main className="vr-status-main">
          <div className="vr-card vr-status-card">
            <p style={{ fontSize: '0.82rem', fontWeight: 700, color: '#005f73', marginBottom: 8 }}>
              {business.name}
            </p>
            <h1>Review Page Currently Unavailable</h1>
            <p>
              This review assistance link is temporarily paused. Please reach out to {business.name}{' '}
              directly if you would like to share feedback.
            </p>
          </div>
        </main>
        <footer className="vr-footer">
          {business.brandName} · {business.tagline}
        </footer>
      </div>
    );
  }

  return <VashtrammReviewPage business={business} isPreview={isPreview} />;
}
