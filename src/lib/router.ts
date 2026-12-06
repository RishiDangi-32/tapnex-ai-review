import { useEffect, useState } from 'react';
import { normalizePublicAppUrl } from '../../shared/constants';

export function navigate(to: string, replace = false): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname + window.location.search === to) return;
  if (replace) {
    window.history.replaceState({}, '', to);
  } else {
    window.history.pushState({}, '', to);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function useLocationPath(): { pathname: string; search: string } {
  const [loc, setLoc] = useState(() => ({
    pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
    search: typeof window !== 'undefined' ? window.location.search : '',
  }));

  useEffect(() => {
    const onChange = () => {
      setLoc({
        pathname: window.location.pathname,
        search: window.location.search,
      });
    };
    window.addEventListener('popstate', onChange);
    return () => window.removeEventListener('popstate', onChange);
  }, []);

  return loc;
}

export type AppRoute =
  | { type: 'customer'; slug: string; isPreview: boolean }
  | { type: 'vashtramm' }
  | { type: 'admin_overview' }
  | { type: 'admin_businesses' }
  | { type: 'admin_business_detail'; id: string }
  | { type: 'admin_settings' };

export function parseRoute(pathname: string, search: string): AppRoute {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';

  // Dedicated Vashtramm React + Framer Motion customer experience
  if (cleanPath.toLowerCase() === '/vashtramm') {
    return { type: 'vashtramm' };
  }

  // Public customer review URL: /r/:slug
  const customerMatch = cleanPath.match(/^\/r\/([a-zA-Z0-9_-]+)$/);
  if (customerMatch) {
    const params = new URLSearchParams(search);
    return {
      type: 'customer',
      slug: customerMatch[1].toLowerCase(),
      isPreview: params.get('preview') === '1',
    };
  }

  // Admin Business Detail: /admin/businesses/:id
  const detailMatch = cleanPath.match(/^\/admin\/businesses\/([a-zA-Z0-9_-]+)$/);
  if (detailMatch) {
    return { type: 'admin_business_detail', id: detailMatch[1] };
  }

  if (cleanPath === '/admin/businesses') {
    return { type: 'admin_businesses' };
  }

  if (cleanPath === '/admin/settings') {
    return { type: 'admin_settings' };
  }

  return { type: 'admin_overview' };
}

export function buildPublicBusinessUrl(slug: string, configuredBaseUrl?: string): string {
  const validConfigured = normalizePublicAppUrl(configuredBaseUrl);
  const origin =
    validConfigured ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  return `${origin}/r/${slug}`;
}
