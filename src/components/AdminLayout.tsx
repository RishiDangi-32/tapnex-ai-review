import { useState, type ReactNode } from 'react';
import {
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  X,
} from 'lucide-react';
import { navigate } from '../lib/router';
import { TapnexLogo } from './TapnexLogo';

export type AdminNavSection = 'overview' | 'businesses' | 'settings';

interface AdminLayoutProps {
  activeSection: AdminNavSection;
  breadcrumb: string;
  adminEmail: string;
  brandName?: string;
  onAddBusiness: () => void;
  onLogout: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: AdminNavSection;
  label: string;
  path: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', path: '/admin', icon: LayoutDashboard },
  { id: 'businesses', label: 'Businesses', path: '/admin/businesses', icon: Building2 },
  { id: 'settings', label: 'Settings', path: '/admin/settings', icon: Settings },
];

export function AdminLayout({
  activeSection,
  breadcrumb,
  adminEmail,
  brandName = 'TAPNEXX',
  onAddBusiness,
  onLogout,
  children,
}: AdminLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (path: string) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex">
      {/* Desktop Sidebar (Midnight Navy) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#101827] text-[#F5F7FA] border-r border-white/10 z-30">
        <div className="h-16 px-6 flex items-center border-b border-white/10">
          <button
            type="button"
            onClick={() => handleNav('/admin')}
            className="text-left focus:outline-none cursor-pointer"
          >
            <TapnexLogo variant="light" brandName={brandName} showProduct compact />
          </button>
        </div>

        <nav className="flex-1 px-3.5 py-5 space-y-1" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#1A253A] text-white'
                    : 'text-[#8793A5] hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#35C6D9]' : 'text-[#8793A5]'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="px-2">
            <p className="text-xs font-medium text-white truncate">{adminEmail}</p>
            <p className="text-[11px] text-[#8793A5] mt-0.5">Platform Administrator</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#8793A5] hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#101827]/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-[#101827] text-[#F5F7FA] flex flex-col z-10 shadow-2xl">
            <div className="h-14 px-5 flex items-center justify-between border-b border-white/10">
              <TapnexLogo variant="light" brandName={brandName} showProduct compact />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#8793A5] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.path)}
                    className={`w-full min-h-[46px] flex items-center gap-3 px-3.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-[#1A253A] text-white'
                        : 'text-[#8793A5] hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#35C6D9]' : 'text-[#8793A5]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/10 space-y-3">
              <div className="px-2">
                <p className="text-xs font-medium text-white truncate">{adminEmail}</p>
                <p className="text-[11px] text-[#8793A5]">Platform Administrator</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLogout();
                }}
                className="w-full min-h-[44px] flex items-center gap-2.5 px-3 rounded-lg text-sm font-medium text-[#8793A5] hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Header */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-[#101827] hover:bg-[#F5F7FA] rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2 text-sm">
              <span className="hidden sm:inline text-[#8793A5] whitespace-nowrap">
                {brandName} Admin
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-semibold text-[#101827] truncate">{breadcrumb}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onAddBusiness}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#101827] hover:bg-[#1A253A] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#35C6D9]" />
            <span>Add Business</span>
          </button>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-20 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-3"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  isActive ? 'text-[#101827]' : 'text-[#8793A5]'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${isActive ? 'text-[#0E8A9B]' : 'text-[#8793A5]'}`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
