import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { prefetchPublicBusiness } from './lib/api';
import { parseRoute } from './lib/router';
import './index.css';

const CUSTOMER_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';
const ADMIN_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';

// Warm critical route chunks & API payloads in parallel before React finishes mounting
const initialRoute =
  typeof window !== 'undefined'
    ? parseRoute(window.location.pathname, window.location.search)
    : null;

if (initialRoute?.type === 'customer') {
  void prefetchPublicBusiness(initialRoute.slug, initialRoute.isPreview).catch(() => {});
  void import('./components/CustomerReviewPage');
  void import('./components/VashtrammReviewPage.jsx');
} else if (initialRoute?.type === 'vashtramm') {
  void import('./components/VashtrammReviewPage.jsx');
}

function loadGoogleFontsNonBlocking(): void {
  if (typeof document === 'undefined' || !document.head) {
    return;
  }
  const isCustomer =
    initialRoute?.type === 'customer' || initialRoute?.type === 'vashtramm';
  const id = isCustomer ? 'tapnexx-google-fonts-customer' : 'tapnexx-google-fonts-admin';
  if (document.getElementById(id)) {
    return;
  }
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = isCustomer ? CUSTOMER_FONTS_HREF : ADMIN_FONTS_HREF;
  document.head.appendChild(link);
}

createRoot(document.getElementById('root')!).render(<App />);

if (typeof window !== 'undefined') {
  if (typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(() => loadGoogleFontsNonBlocking());
  } else {
    window.setTimeout(loadGoogleFontsNonBlocking, 0);
  }
}
