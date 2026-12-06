import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const GOOGLE_FONTS_STYLESHEET_ID = 'tapnexx-google-fonts';
const GOOGLE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&family=JetBrains+Mono:wght@400;500;600&family=Noto+Sans+Devanagari:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';

function loadGoogleFontsNonBlocking(): void {
  if (typeof document === 'undefined' || !document.head) {
    return;
  }
  if (document.getElementById(GOOGLE_FONTS_STYLESHEET_ID)) {
    return;
  }
  const link = document.createElement('link');
  link.id = GOOGLE_FONTS_STYLESHEET_ID;
  link.rel = 'stylesheet';
  link.href = GOOGLE_FONTS_HREF;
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
