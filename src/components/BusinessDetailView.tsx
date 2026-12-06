import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Info,
  Link2,
  Power,
  Tags,
  Trash2,
} from 'lucide-react';
import {
  isDirectGoogleReviewUrl,
  type BusinessRecord,
  type DailyStatPoint,
} from '../../shared/constants';
import { api, ApiError } from '../lib/api';
import { buildPublicBusinessUrl, navigate } from '../lib/router';
import { BusinessKeywordManager } from './BusinessKeywordManager';
import { ConnectWithUsManager } from './ConnectWithUsManager';
import { QrCodePanel } from './QrCodePanel';

interface BusinessDetailViewProps {
  businessId: string;
  refreshTrigger: number;
  publicBaseUrl?: string;
  onEditBusiness: (business: BusinessRecord) => void;
  onDataChanged: () => void;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatShortDay(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function BusinessDetailView({
  businessId,
  refreshTrigger,
  publicBaseUrl,
  onEditBusiness,
  onDataChanged,
}: BusinessDetailViewProps) {
  const [business, setBusiness] = useState<BusinessRecord | null>(null);
  const [dailyStats, setDailyStats] = useState<DailyStatPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteConfirmSlug, setDeleteConfirmSlug] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadDetail = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getBusinessDetail(businessId);
      setBusiness(res.business);
      setDailyStats(res.dailyStats);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load business details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [businessId, refreshTrigger]);

  const handleToggleActive = async () => {
    if (!business) return;
    setUpdatingStatus(true);
    try {
      const res = await api.updateBusiness(business.id, { active: !business.active });
      setBusiness(res.business);
      onDataChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update business status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!business) return;
    const normalizedInput = deleteConfirmSlug.trim().toLowerCase();
    if (normalizedInput !== business.slug) return;
    setDeleting(true);
    try {
      await api.deleteBusiness(business.id, normalizedInput);
      onDataChanged();
      navigate('/admin/businesses');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete business.');
      setDeleting(false);
    }
  };

  if (loading && !business) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 bg-white border border-slate-200 rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl h-80 animate-pulse" />
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl h-80 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !business) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <p className="text-sm font-medium text-red-700">{error || 'Business not found.'}</p>
        <button
          type="button"
          onClick={() => navigate('/admin/businesses')}
          className="min-h-[40px] px-4 rounded-lg bg-[#101827] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Businesses
        </button>
      </div>
    );
  }

  const publicUrl = buildPublicBusinessUrl(business.slug, publicBaseUrl);
  const chartData = dailyStats.map((d) => ({
    ...d,
    label: formatShortDay(d.date),
  }));
  const hasStats = dailyStats.some((d) => d.pageVisits > 0 || d.generationCount > 0);

  return (
    <div className="space-y-6">
      {/* Top Bar Back & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => navigate('/admin/businesses')}
            className="text-xs font-medium text-[#4C586B] hover:text-[#101827] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Businesses
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101827] tracking-tight">
            {business.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#4C586B]">
            <span>{business.category}</span>
            <span aria-hidden="true">·</span>
            <span className={business.active ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
              {business.active ? 'Active' : 'Inactive'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Created {formatDate(business.createdAt)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onEditBusiness(business)}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-[#F5F7FA] text-sm font-medium text-[#101827] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Edit3 className="w-4 h-4 text-[#4C586B]" />
            Edit
          </button>
          <button
            type="button"
            disabled={updatingStatus}
            onClick={handleToggleActive}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-[#F5F7FA] text-sm font-medium text-[#101827] inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-50 cursor-pointer"
          >
            <Power className={`w-4 h-4 ${business.active ? 'text-amber-600' : 'text-emerald-600'}`} />
            {updatingStatus ? 'Updating...' : business.active ? 'Deactivate' : 'Activate'}
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteConfirmSlug('');
              setConfirmDelete(true);
            }}
            className="min-h-[42px] px-3.5 py-2 rounded-lg bg-white border border-red-200 hover:bg-red-50 text-sm font-medium text-red-700 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Details + Stats */}
        <div className="lg:col-span-7 space-y-6">
          {/* Aggregate Metrics */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-[#4C586B]">Aggregate Page Visits</p>
              <p
                className="text-3xl font-bold tabular-nums text-[#101827] mt-2"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {business.totalVisits.toLocaleString()}
              </p>
              <p className="text-xs text-[#8793A5] mt-1">All-time anonymous visits</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-[#4C586B]">Aggregate AI Generations</p>
              <p
                className="text-3xl font-bold tabular-nums text-[#0E8A9B] mt-2"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {business.totalGenerations.toLocaleString()}
              </p>
              <p className="text-xs text-[#8793A5] mt-1">No review text stored</p>
            </div>
          </div>

          {/* Profile Details */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-[#101827]">Business Configuration</h2>

            <dl className="divide-y divide-slate-100 text-sm">
              <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                <dt className="text-xs font-medium text-[#4C586B]">Business Name</dt>
                <dd className="sm:col-span-2 font-medium text-[#101827]">{business.name}</dd>
              </div>
              <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                <dt className="text-xs font-medium text-[#4C586B]">Category</dt>
                <dd className="sm:col-span-2 text-[#101827]">{business.category}</dd>
              </div>
              {business.description && (
                <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                  <dt className="text-xs font-medium text-[#4C586B]">Description</dt>
                  <dd className="sm:col-span-2 text-[#4C586B]">{business.description}</dd>
                </div>
              )}
              <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                <dt className="text-xs font-medium text-[#4C586B]">Google Review Destination</dt>
                <dd className="sm:col-span-2 min-w-0 space-y-1.5">
                  <a
                    href={business.googleReviewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-xs text-[#0E8A9B] hover:underline break-all inline-flex items-start gap-1.5"
                  >
                    <span>{business.googleReviewUrl}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  </a>
                  {isDirectGoogleReviewUrl(business.googleReviewUrl) ? (
                    <p className="text-xs text-emerald-700 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Direct review popup link — opens Google&apos;s review box directly.</span>
                    </p>
                  ) : (
                    <p className="text-xs text-amber-800 inline-flex items-start gap-1.5">
                      <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        General Google Maps link — edit to use a direct{' '}
                        <code className="font-mono">g.page/r/.../review</code> or{' '}
                        <code className="font-mono">writereview?placeid=...</code> link so the
                        review popup opens directly.
                      </span>
                    </p>
                  )}
                </dd>
              </div>
              <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                <dt className="text-xs font-medium text-[#4C586B]">Google Maps Directions</dt>
                <dd className="sm:col-span-2 min-w-0">
                  {business.connectLinks?.googleMaps?.enabled && business.connectLinks.googleMaps.value ? (
                    <a
                      href={business.connectLinks.googleMaps.value}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs text-[#0E8A9B] hover:underline break-all inline-flex items-start gap-1.5"
                    >
                      <span>{business.connectLinks.googleMaps.value}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    </a>
                  ) : (
                    <span className="text-xs text-[#8793A5]">
                      Not added (use Edit to add a Google Maps directions link)
                    </span>
                  )}
                </dd>
              </div>
              <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                <dt className="text-xs font-medium text-[#4C586B]">Last Updated</dt>
                <dd className="sm:col-span-2 text-xs text-[#4C586B]">
                  {formatDate(business.updatedAt)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Dedicated Per-Business Keyword Management */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#101827] inline-flex items-center gap-2">
                  <Tags className="w-4 h-4 text-[#0E8A9B]" />
                  <span>Keyword Management (English & हिंदी)</span>
                </h2>
                <p className="text-xs text-[#4C586B] mt-1">
                  Manage default and custom keywords for {business.name}. Every change saves
                  immediately and applies only to this business.
                </p>
              </div>
            </div>

            <BusinessKeywordManager
              mode="direct"
              businessId={business.id}
              businessName={business.name}
              category={business.category}
              customKeywords={business.customKeywords}
              disabledKeywords={business.disabledKeywords ?? []}
              onSaved={(updated) => {
                setBusiness(updated);
                onDataChanged();
              }}
            />
          </div>

          {/* Dedicated Per-Business Connect With Us Links (Strictly Optional) */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#101827] inline-flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#0E8A9B]" />
                <span>Connect With Us Links</span>
              </h2>
              <p className="text-xs text-[#4C586B] mt-1">
                Optionally enable contact, social, or custom links for {business.name}. Only
                enabled links with a valid destination appear below the customer review form.
              </p>
            </div>

            <ConnectWithUsManager
              mode="direct"
              businessId={business.id}
              businessName={business.name}
              connectLinks={business.connectLinks}
              onSaved={(updated) => {
                setBusiness(updated);
                onDataChanged();
              }}
            />
          </div>

          {/* 14-Day Trend */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#101827]">14-Day Activity Breakdown</h2>
            {hasStats ? (
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#4C586B' }}
                      tickLine={false}
                      axisLine={{ stroke: '#E2E8F0' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#4C586B' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#101827',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#F5F7FA',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="pageVisits" name="Visits" fill="#101827" radius={[4, 4, 0, 0]} />
                    <Bar
                      dataKey="generationCount"
                      name="AI Generations"
                      fill="#35C6D9"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-[#4C586B] bg-[#F5F7FA] rounded-lg p-4">
                No visits or AI generations logged in the past 14 days for this business.
              </p>
            )}
          </div>
        </div>

        {/* Right Column: QR & NFC Link Generator */}
        <div className="lg:col-span-5">
          <QrCodePanel
            businessName={business.name}
            slug={business.slug}
            publicUrl={publicUrl}
            active={business.active}
          />
        </div>
      </div>

      {/* Delete Modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101827]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-[#101827]">Delete {business.name}?</h3>
            <p className="text-sm text-[#4C586B] leading-relaxed">
              Deleting this business permanently disables{' '}
              <code className="font-mono text-xs">/r/{business.slug}</code> and removes its
              aggregate usage history. Consider deactivating instead if you plan to reuse printed
              QR codes or programmed NFC cards later.
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="detail-confirm-delete-slug"
                className="block text-xs font-medium text-[#4C586B]"
              >
                Type <code className="font-mono font-semibold text-[#101827]">{business.slug}</code>{' '}
                to confirm permanent deletion:
              </label>
              <input
                id="detail-confirm-delete-slug"
                type="text"
                autoComplete="off"
                value={deleteConfirmSlug}
                onChange={(e) => setDeleteConfirmSlug(e.target.value)}
                placeholder={business.slug}
                disabled={deleting}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-red-500"
              />
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  setDeleteConfirmSlug('');
                }}
                disabled={deleting}
                className="min-h-[44px] px-4 rounded-lg bg-white border border-slate-300 text-sm font-medium text-[#101827] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting || deleteConfirmSlug.trim().toLowerCase() !== business.slug}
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
