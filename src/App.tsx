import { lazy, Suspense, useEffect, useState } from 'react';
import type { BusinessRecord } from '../shared/constants';
import { api, setAuthToken, setOnUnauthorized } from './lib/api';
import { navigate, parseRoute, useLocationPath } from './lib/router';
import type { AdminNavSection } from './components/AdminLayout';
import { ErrorBoundary } from './components/ErrorBoundary';

// Route-level lazy loading so public /r/:slug pages never download Recharts, QRCode, or Admin UI
const CustomerReviewPage = lazy(() =>
  import('./components/CustomerReviewPage').then((m) => ({ default: m.CustomerReviewPage }))
);
const VashtrammReviewPage = lazy(() =>
  import('./components/VashtrammReviewPage.jsx').then((m) => ({ default: m.VashtrammReviewPage }))
);
const AdminAuthScreen = lazy(() =>
  import('./components/AdminAuthScreen').then((m) => ({ default: m.AdminAuthScreen }))
);
const AdminLayout = lazy(() =>
  import('./components/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const AdminOverview = lazy(() =>
  import('./components/AdminOverview').then((m) => ({ default: m.AdminOverview }))
);
const BusinessesView = lazy(() =>
  import('./components/BusinessesView').then((m) => ({ default: m.BusinessesView }))
);
const BusinessDetailView = lazy(() =>
  import('./components/BusinessDetailView').then((m) => ({ default: m.BusinessDetailView }))
);
const BusinessFormModal = lazy(() =>
  import('./components/BusinessFormModal').then((m) => ({ default: m.BusinessFormModal }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);

function FullPageSpinner() {
  return (
    <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-[#101827] border-t-[#35C6D9] rounded-full animate-spin" />
    </div>
  );
}

function SectionSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-9 w-56 bg-white border border-slate-200 rounded-lg animate-pulse" />
      <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
    </div>
  );
}

export default function App() {
  const { pathname, search } = useLocationPath();
  const route = parseRoute(pathname, search);

  const [authChecking, setAuthChecking] = useState(true);
  const [initialized, setInitialized] = useState(false);
  const [envManaged, setEnvManaged] = useState(false);
  const [setupEnabled, setSetupEnabled] = useState(false);
  const [setupTokenRequired, setSetupTokenRequired] = useState(false);
  const [admin, setAdmin] = useState<{ email: string; role: string } | null>(null);

  const [brandName, setBrandName] = useState('TAPNEXX');
  const [publicAppUrl, setPublicAppUrl] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBusiness, setEditingBusiness] = useState<BusinessRecord | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const isCustomerRoute = route.type === 'customer' || route.type === 'vashtramm';

  useEffect(() => {
    if (route.type === 'customer') {
      void import('./components/VashtrammReviewPage.jsx');
    }
  }, [route.type]);

  useEffect(() => {
    setOnUnauthorized(() => {
      setAdmin(null);
      setAuthToken(null);
    });
    return () => setOnUnauthorized(null);
  }, []);

  useEffect(() => {
    if (isCustomerRoute) {
      setAuthChecking(false);
      return;
    }

    let cancelled = false;
    setAuthChecking(true);
    api
      .getAuthStatus()
      .then((status) => {
        if (cancelled) return;
        setInitialized(status.initialized);
        setEnvManaged(status.envManaged);
        setSetupEnabled(Boolean(status.setupEnabled));
        setSetupTokenRequired(Boolean(status.setupTokenRequired));
        setAdmin(status.authenticated ? status.admin : null);
      })
      .catch(() => {
        if (!cancelled) {
          setAdmin(null);
          setSetupEnabled(false);
        }
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isCustomerRoute]);

  useEffect(() => {
    if (!isCustomerRoute && typeof document !== 'undefined') {
      document.title = brandName;
    }
  }, [brandName, isCustomerRoute]);

  useEffect(() => {
    if (!admin || isCustomerRoute) return;
    api
      .getSettings()
      .then((res) => {
        setBrandName(res.settings.brandName);
        setPublicAppUrl(res.settings.publicAppUrl);
      })
      .catch(() => {
        // Non-blocking settings preload
      });
  }, [admin, isCustomerRoute]);

  // Public Customer Review Page (/r/:slug) — isolated lightweight bundle
  if (route.type === 'customer') {
    return (
      <ErrorBoundary brandName={brandName} resetKey={pathname}>
        <Suspense fallback={<FullPageSpinner />}>
          <CustomerReviewPage slug={route.slug} isPreview={route.isPreview} />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (route.type === 'vashtramm') {
    return (
      <ErrorBoundary brandName={brandName} resetKey={pathname}>
        <Suspense fallback={<FullPageSpinner />}>
          <VashtrammReviewPage />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (authChecking) {
    return <FullPageSpinner />;
  }

  if (!admin) {
    return (
      <ErrorBoundary brandName={brandName} resetKey={pathname}>
        <Suspense fallback={<FullPageSpinner />}>
          <AdminAuthScreen
            initialized={initialized}
            envManaged={envManaged}
            setupEnabled={setupEnabled}
            setupTokenRequired={setupTokenRequired}
            onAuthenticated={(token, principal) => {
              setAuthToken(token);
              setAdmin(principal);
              setInitialized(true);
              setSetupEnabled(false);
              if (pathname === '/') {
                navigate('/admin', true);
              }
            }}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  const activeSection: AdminNavSection =
    route.type === 'admin_settings'
      ? 'settings'
      : route.type === 'admin_businesses' || route.type === 'admin_business_detail'
        ? 'businesses'
        : 'overview';

  const breadcrumb =
    route.type === 'admin_settings'
      ? 'Platform Settings'
      : route.type === 'admin_businesses'
        ? 'Manage Businesses'
        : route.type === 'admin_business_detail'
          ? 'Business Details'
          : 'Dashboard Overview';

  const handleOpenAdd = () => {
    setEditingBusiness(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (biz: BusinessRecord) => {
    setEditingBusiness(biz);
    setModalOpen(true);
  };

  const handleSavedBusiness = (saved: BusinessRecord) => {
    const wasNew = !editingBusiness;
    setModalOpen(false);
    setEditingBusiness(null);
    setRefreshTrigger((n) => n + 1);
    if (wasNew) {
      navigate(`/admin/businesses/${saved.id}`);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setAdmin(null);
    navigate('/admin', true);
  };

  return (
    <ErrorBoundary brandName={brandName} resetKey={pathname}>
      <Suspense fallback={<FullPageSpinner />}>
        <AdminLayout
          activeSection={activeSection}
          breadcrumb={breadcrumb}
          adminEmail={admin.email}
          brandName={brandName}
          onAddBusiness={handleOpenAdd}
          onLogout={handleLogout}
        >
          <ErrorBoundary brandName={brandName} resetKey={pathname}>
            <Suspense fallback={<SectionSkeleton />}>
              {route.type === 'admin_overview' && (
                <AdminOverview
                  refreshTrigger={refreshTrigger}
                  onAddBusiness={handleOpenAdd}
                />
              )}

              {route.type === 'admin_businesses' && (
                <BusinessesView
                  refreshTrigger={refreshTrigger}
                  publicBaseUrl={publicAppUrl}
                  onAddBusiness={handleOpenAdd}
                  onEditBusiness={handleOpenEdit}
                  onDataChanged={() => setRefreshTrigger((n) => n + 1)}
                />
              )}

              {route.type === 'admin_business_detail' && (
                <BusinessDetailView
                  businessId={route.id}
                  refreshTrigger={refreshTrigger}
                  publicBaseUrl={publicAppUrl}
                  onEditBusiness={handleOpenEdit}
                  onDataChanged={() => setRefreshTrigger((n) => n + 1)}
                />
              )}

              {route.type === 'admin_settings' && (
                <SettingsView
                  onSettingsUpdated={(nextBrand, nextUrl) => {
                    setBrandName(nextBrand);
                    setPublicAppUrl(nextUrl);
                  }}
                />
              )}
            </Suspense>
          </ErrorBoundary>
        </AdminLayout>

        {modalOpen && (
          <Suspense fallback={null}>
            <BusinessFormModal
              existing={editingBusiness}
              onClose={() => {
                setModalOpen(false);
                setEditingBusiness(null);
              }}
              onSaved={handleSavedBusiness}
            />
          </Suspense>
        )}
      </Suspense>
    </ErrorBoundary>
  );
}
