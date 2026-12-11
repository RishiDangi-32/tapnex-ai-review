import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Link2,
  Plus,
  QrCode,
  Search,
  Tags,
  Trash2,
  X,
} from 'lucide-react';
import { getActiveCustomerConnectLinks } from '../../shared/connectLinks';
import {
  BUSINESS_CATEGORIES,
  splitCustomKeywordsByLanguage,
  type BusinessRecord,
} from '../../shared/constants';
import { api, ApiError, copyTextReliably } from '../lib/api';
import { buildPublicBusinessUrl, navigate } from '../lib/router';
import { BusinessKeywordManager } from './BusinessKeywordManager';
import { ConnectWithUsManager } from './ConnectWithUsManager';

interface BusinessesViewProps {
  refreshTrigger: number;
  publicBaseUrl?: string;
  onAddBusiness: () => void;
  onEditBusiness: (business: BusinessRecord) => void;
  onDataChanged: () => void;
}

export function BusinessesView({
  refreshTrigger,
  publicBaseUrl,
  onAddBusiness,
  onEditBusiness,
  onDataChanged,
}: BusinessesViewProps) {
  const [businesses, setBusinesses] = useState<BusinessRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [loadingEditId, setLoadingEditId] = useState<string | null>(null);
  const [keywordTarget, setKeywordTarget] = useState<BusinessRecord | null>(null);
  const [connectTarget, setConnectTarget] = useState<BusinessRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BusinessRecord | null>(null);
  const [deleteConfirmSlug, setDeleteConfirmSlug] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadBusinesses = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listBusinesses({
        search: search.trim() || undefined,
        category: categoryFilter,
        status: statusFilter,
        summary: true,
      });
      setBusinesses(res.businesses);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load businesses.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenEdit = async (biz: BusinessRecord) => {
    setLoadingEditId(biz.id);
    setError('');
    try {
      const res = await api.getBusinessDetail(biz.id);
      onEditBusiness(res.business);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load business profile for editing.');
    } finally {
      setLoadingEditId(null);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadBusinesses();
    }, 140);
    return () => window.clearTimeout(timer);
  }, [search, categoryFilter, statusFilter, refreshTrigger]);

  const handleCopyLink = async (biz: BusinessRecord) => {
    const url = buildPublicBusinessUrl(biz.slug, publicBaseUrl);
    const ok = await copyTextReliably(url);
    if (ok) {
      setCopiedId(biz.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const handleToggleActive = async (biz: BusinessRecord) => {
    setTogglingId(biz.id);
    try {
      const res = await api.updateBusiness(biz.id, { active: !biz.active });
      setBusinesses((prev) => prev.map((b) => (b.id === biz.id ? res.business : b)));
      onDataChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const normalizedInput = deleteConfirmSlug.trim().toLowerCase();
    if (normalizedInput !== deleteTarget.slug) return;
    setDeleting(true);
    try {
      await api.deleteBusiness(deleteTarget.id, normalizedInput);
      setBusinesses((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      setDeleteTarget(null);
      setDeleteConfirmSlug('');
      onDataChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete business.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101827] tracking-tight">
            Manage Businesses
          </h1>
          <p className="text-sm text-[#4C586B] mt-1">
            Add shops, update Google Review destinations, and distribute permanent QR and NFC links.
          </p>
        </div>
        <div className="text-xs font-medium text-[#4C586B] tabular-nums">
          {businesses.length} {businesses.length === 1 ? 'business' : 'businesses'} shown
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8793A5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by business name, slug, or description..."
            aria-label="Search businesses"
            className="w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-lg border border-slate-200 bg-[#F5F7FA] focus:bg-white text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9] transition"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-sm text-[#101827] focus:outline-none focus:border-[#35C6D9]"
        >
          <option value="All">All Categories</option>
          {BUSINESS_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        {/* Interactive Status Segmented Control */}
        <div className="flex items-center p-1 bg-[#F5F7FA] border border-slate-200 rounded-lg shrink-0">
          {(['all', 'active', 'inactive'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === status
                  ? 'bg-white text-[#101827] shadow-xs'
                  : 'text-[#4C586B] hover:text-[#101827]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Business Directory */}
      {loading && businesses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="p-5 h-20 animate-pulse" />
          ))}
        </div>
      ) : businesses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center space-y-3">
          <p className="text-base font-semibold text-[#101827]">
            {search || categoryFilter !== 'All' || statusFilter !== 'all'
              ? 'No businesses match your current filters'
              : 'No businesses added yet'}
          </p>
          <p className="text-sm text-[#4C586B] max-w-md mx-auto">
            {search || categoryFilter !== 'All' || statusFilter !== 'all'
              ? 'Try clearing your search query or switching the category/status filter.'
              : 'Add your first local shop to generate its permanent customer URL, QR code, and NFC link.'}
          </p>
          {!(search || categoryFilter !== 'All' || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={onAddBusiness}
              className="mt-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#101827] hover:bg-[#1A253A] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#35C6D9]" />
              Add First Business
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-medium text-[#4C586B]">
                    <th className="py-3.5 px-6">Business</th>
                    <th className="py-3.5 px-4">Customer URL</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Visits</th>
                    <th className="py-3.5 px-4 text-right">AI Drafts</th>
                    <th className="py-3.5 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {businesses.map((biz) => (
                    <tr key={biz.id} className="hover:bg-[#F5F7FA]/80 transition-colors">
                      <td className="py-4 px-6">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/businesses/${biz.id}`)}
                          className="text-left group cursor-pointer"
                        >
                          <p className="font-semibold text-[#101827] group-hover:text-[#0E8A9B] transition-colors">
                            {biz.name}
                          </p>
                          <p className="text-xs text-[#4C586B] mt-0.5">
                            {biz.category}
                            {(() => {
                              const split = splitCustomKeywordsByLanguage(biz.customKeywords);
                              const disabledCount = biz.disabledKeywords?.length ?? 0;
                              const connectCount = getActiveCustomerConnectLinks(
                                biz.connectLinks
                              ).length;
                              const parts: string[] = [];
                              if (split.en.length > 0) parts.push(`${split.en.length} custom EN`);
                              if (split.hi.length > 0) parts.push(`${split.hi.length} custom हिंदी`);
                              if (disabledCount > 0) parts.push(`${disabledCount} disabled`);
                              if (connectCount > 0) {
                                parts.push(
                                  `${connectCount} connect ${connectCount === 1 ? 'link' : 'links'}`
                                );
                              }
                              return parts.length > 0 ? (
                                <>
                                  {' '}
                                  <span aria-hidden="true">·</span> {parts.join(' · ')}
                                </>
                              ) : null;
                            })()}
                          </p>
                        </button>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          <code className="text-xs font-mono text-[#101827]">/r/{biz.slug}</code>
                          <button
                            type="button"
                            onClick={() => handleCopyLink(biz)}
                            title="Copy full customer link"
                            className="p-1.5 rounded-md text-[#4C586B] hover:text-[#101827] hover:bg-slate-200/70 transition-colors cursor-pointer"
                          >
                            {copiedId === biz.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <button
                          type="button"
                          disabled={togglingId === biz.id}
                          onClick={() => handleToggleActive(biz)}
                          className={`text-xs font-semibold transition-opacity disabled:opacity-50 cursor-pointer ${
                            biz.active
                              ? 'text-emerald-700 hover:text-emerald-900'
                              : 'text-amber-700 hover:text-amber-900'
                          }`}
                        >
                          {togglingId === biz.id
                            ? 'Updating...'
                            : biz.active
                              ? 'Active'
                              : 'Inactive'}
                        </button>
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-xs tabular-nums text-[#101827]">
                        {biz.totalVisits.toLocaleString()}
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-xs tabular-nums text-[#101827]">
                        {biz.totalGenerations.toLocaleString()}
                      </td>
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setKeywordTarget(biz)}
                            title="Manage English & Hindi Keywords"
                            className="min-h-[36px] px-2.5 py-1.5 rounded-md text-xs font-medium text-[#101827] hover:bg-slate-200/70 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Tags className="w-3.5 h-3.5 text-[#0E8A9B]" />
                            Keywords
                          </button>
                          <button
                            type="button"
                            onClick={() => setConnectTarget(biz)}
                            title="Manage Connect With Us Links"
                            className="min-h-[36px] px-2.5 py-1.5 rounded-md text-xs font-medium text-[#101827] hover:bg-slate-200/70 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Link2 className="w-3.5 h-3.5 text-[#0E8A9B]" />
                            Connect
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/businesses/${biz.id}`)}
                            title="View Details & QR Code"
                            className="min-h-[36px] px-2.5 py-1.5 rounded-md text-xs font-medium text-[#101827] hover:bg-slate-200/70 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5 text-[#0E8A9B]" />
                            QR & Details
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/r/${biz.slug}?preview=1`)}
                            title="Preview Customer Page"
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-[#4C586B] hover:text-[#101827] hover:bg-slate-200/70 cursor-pointer"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={loadingEditId === biz.id}
                            onClick={() => handleOpenEdit(biz)}
                            title="Edit Business"
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-[#4C586B] hover:text-[#101827] hover:bg-slate-200/70 disabled:opacity-50 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteConfirmSlug('');
                              setDeleteTarget(biz);
                            }}
                            title="Delete Business"
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-[#4C586B] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List View */}
          <div className="md:hidden space-y-3">
            {businesses.map((biz) => (
              <div
                key={biz.id}
                className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/businesses/${biz.id}`)}
                    className="text-left min-w-0 cursor-pointer"
                  >
                    <p className="font-semibold text-[#101827] truncate">{biz.name}</p>
                    <p className="text-xs text-[#4C586B] mt-0.5">
                      {biz.category} ·{' '}
                      <span className={biz.active ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                        {biz.active ? 'Active' : 'Inactive'}
                      </span>
                    </p>
                    {(() => {
                      const split = splitCustomKeywordsByLanguage(biz.customKeywords);
                      const disabledCount = biz.disabledKeywords?.length ?? 0;
                      const connectCount = getActiveCustomerConnectLinks(biz.connectLinks).length;
                      const parts: string[] = [];
                      if (split.en.length > 0) parts.push(`${split.en.length} custom EN`);
                      if (split.hi.length > 0) parts.push(`${split.hi.length} custom हिंदी`);
                      if (disabledCount > 0) parts.push(`${disabledCount} disabled`);
                      if (connectCount > 0) {
                        parts.push(
                          `${connectCount} connect ${connectCount === 1 ? 'link' : 'links'}`
                        );
                      }
                      return parts.length > 0 ? (
                        <p className="text-[11px] text-[#8793A5] mt-0.5">{parts.join(' · ')}</p>
                      ) : null;
                    })()}
                  </button>
                  <span className="font-mono text-xs text-[#4C586B] shrink-0">
                    {biz.totalVisits}v / {biz.totalGenerations}ai
                  </span>
                </div>

                <div className="text-xs font-mono text-[#4C586B] bg-[#F5F7FA] rounded-lg px-3 py-2 truncate">
                  /r/{biz.slug}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/businesses/${biz.id}`)}
                    className="min-h-[42px] rounded-lg bg-[#101827] text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5 text-[#35C6D9]" />
                    QR & Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setConnectTarget(biz)}
                    className="min-h-[42px] rounded-lg bg-[#F5F7FA] border border-slate-200 text-[#101827] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5 text-[#0E8A9B]" />
                    Connect Links
                  </button>
                  <button
                    type="button"
                    onClick={() => setKeywordTarget(biz)}
                    className="min-h-[42px] rounded-lg bg-white border border-slate-200 text-[#101827] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Tags className="w-3.5 h-3.5 text-[#0E8A9B]" />
                    Keywords
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyLink(biz)}
                    className="min-h-[42px] rounded-lg bg-white border border-slate-200 text-[#101827] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === biz.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Link
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={loadingEditId === biz.id}
                    onClick={() => handleOpenEdit(biz)}
                    className="col-span-2 min-h-[40px] rounded-lg bg-white border border-slate-200 text-[#101827] text-xs font-medium flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {loadingEditId === biz.id ? 'Loading Business...' : 'Edit Business'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Per-Business Keyword Management Modal (Reuses Unified BusinessKeywordManager) */}
      {keywordTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101827]/60 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kw-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-xl my-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <div>
                <h2 id="kw-modal-title" className="text-lg font-bold text-[#101827]">
                  Manage Keywords — {keywordTarget.name}
                </h2>
                <p className="text-xs text-[#4C586B] mt-0.5">
                  Category: <span className="font-medium text-[#101827]">{keywordTarget.category}</span> ·
                  Changes save immediately for this business only.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setKeywordTarget(null)}
                aria-label="Close keyword manager"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#8793A5] hover:text-[#101827] hover:bg-[#F5F7FA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-6 py-5">
              <BusinessKeywordManager
                mode="direct"
                businessId={keywordTarget.id}
                businessName={keywordTarget.name}
                category={keywordTarget.category}
                customKeywords={keywordTarget.customKeywords}
                disabledKeywords={keywordTarget.disabledKeywords ?? []}
                onSaved={(updated) => {
                  setKeywordTarget(updated);
                  setBusinesses((prev) =>
                    prev.map((item) => (item.id === updated.id ? updated : item))
                  );
                  onDataChanged();
                }}
              />
            </div>
            <div className="px-6 py-3.5 border-t border-slate-100 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setKeywordTarget(null)}
                className="min-h-[40px] px-4 rounded-lg bg-[#101827] hover:bg-[#1A253A] text-white text-sm font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Per-Business Connect With Us Modal (Reuses Unified ConnectWithUsManager) */}
      {connectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101827]/60 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="connect-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-xl my-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <div>
                <h2 id="connect-modal-title" className="text-lg font-bold text-[#101827]">
                  Connect With Us — {connectTarget.name}
                </h2>
                <p className="text-xs text-[#4C586B] mt-0.5">
                  Enable only the social, contact, or custom links you want shown on{' '}
                  <code className="font-mono">/r/{connectTarget.slug}</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConnectTarget(null)}
                aria-label="Close connect links manager"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#8793A5] hover:text-[#101827] hover:bg-[#F5F7FA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-6 py-5">
              <ConnectWithUsManager
                mode="direct"
                businessId={connectTarget.id}
                businessName={connectTarget.name}
                connectLinks={connectTarget.connectLinks}
                onSaved={(updated) => {
                  setConnectTarget(updated);
                  setBusinesses((prev) =>
                    prev.map((item) => (item.id === updated.id ? updated : item))
                  );
                  onDataChanged();
                }}
              />
            </div>
            <div className="px-6 py-3.5 border-t border-slate-100 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setConnectTarget(null)}
                className="min-h-[40px] px-4 rounded-lg bg-[#101827] hover:bg-[#1A253A] text-white text-sm font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101827]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-biz-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 id="delete-biz-title" className="text-lg font-bold text-[#101827]">
              Delete Business?
            </h3>
            <p className="text-sm text-[#4C586B] leading-relaxed">
              Are you sure you want to permanently remove{' '}
              <span className="font-semibold text-[#101827]">{deleteTarget.name}</span>? Its
              permanent QR/NFC link (
              <code className="font-mono text-xs">/r/{deleteTarget.slug}</code>) and aggregate usage
              history will be permanently deleted. If you only want to pause it temporarily,
              deactivate it instead.
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="confirm-delete-slug"
                className="block text-xs font-medium text-[#4C586B]"
              >
                Type <code className="font-mono font-semibold text-[#101827]">{deleteTarget.slug}</code>{' '}
                to confirm permanent deletion:
              </label>
              <input
                id="confirm-delete-slug"
                type="text"
                autoComplete="off"
                value={deleteConfirmSlug}
                onChange={(e) => setDeleteConfirmSlug(e.target.value)}
                placeholder={deleteTarget.slug}
                disabled={deleting}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-red-500"
              />
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteConfirmSlug('');
                }}
                disabled={deleting}
                className="min-h-[44px] px-4 rounded-lg bg-white border border-slate-300 text-sm font-medium text-[#101827] hover:bg-[#F5F7FA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={
                  deleting || deleteConfirmSlug.trim().toLowerCase() !== deleteTarget.slug
                }
                className="min-h-[44px] px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
