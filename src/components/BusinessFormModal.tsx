import { useState, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, Link2, X } from 'lucide-react';
import {
  createDefaultConnectLinks,
  getActiveCustomerConnectLinks,
  validateConnectLinksPayload,
  type ConnectLinksConfig,
} from '../../shared/connectLinks';
import {
  BUSINESS_CATEGORIES,
  getBilingualKeywordsForCategory,
  normalizeKeywordKey,
  validateGoogleReviewUrl,
  type BusinessCategory,
  type BusinessRecord,
} from '../../shared/constants';
import { api, ApiError } from '../lib/api';
import { BusinessKeywordManager } from './BusinessKeywordManager';
import { ConnectWithUsManager } from './ConnectWithUsManager';

interface BusinessFormModalProps {
  existing?: BusinessRecord | null;
  onClose: () => void;
  onSaved: (business: BusinessRecord) => void;
}

export function BusinessFormModal({ existing, onClose, onSaved }: BusinessFormModalProps) {
  const isEditing = Boolean(existing);

  const [name, setName] = useState(existing?.name ?? '');
  const [category, setCategory] = useState<BusinessCategory>(existing?.category ?? 'Restaurant');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [googleReviewUrl, setGoogleReviewUrl] = useState(existing?.googleReviewUrl ?? '');
  const [customKeywords, setCustomKeywords] = useState<string[]>(existing?.customKeywords ?? []);
  const [disabledKeywords, setDisabledKeywords] = useState<string[]>(
    existing?.disabledKeywords ?? []
  );
  const [connectLinks, setConnectLinks] = useState<ConnectLinksConfig>(
    () => existing?.connectLinks ?? createDefaultConnectLinks()
  );
  const [connectSectionOpen, setConnectSectionOpen] = useState<boolean>(
    () => getActiveCustomerConnectLinks(existing?.connectLinks).length > 0
  );
  const [active, setActive] = useState<boolean>(existing?.active ?? true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleCategoryChange = (nextCategory: BusinessCategory) => {
    setCategory(nextCategory);
    // Keep only disabled keywords that still exist in the newly selected category
    const validKeys = new Set(
      getBilingualKeywordsForCategory(nextCategory).map((item) => normalizeKeywordKey(item.en))
    );
    setDisabledKeywords((prev) =>
      prev.filter((item) => validKeys.has(normalizeKeywordKey(item)))
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError('Business name must be at least 2 characters.');
      return;
    }

    const urlCheck = validateGoogleReviewUrl(googleReviewUrl);
    if (!urlCheck.valid || !urlCheck.normalized) {
      setError(urlCheck.error || 'Enter a valid HTTPS Google Review URL.');
      return;
    }

    const connectCheck = validateConnectLinksPayload(connectLinks);
    if (!connectCheck.valid || !connectCheck.config) {
      setConnectSectionOpen(true);
      setError(connectCheck.error || 'Please fix invalid Connect With Us links before saving.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: trimmedName,
        category,
        description: description.trim(),
        googleReviewUrl: urlCheck.normalized,
        customKeywords,
        disabledKeywords,
        connectLinks: connectCheck.config,
        active,
      };
      const res = existing
        ? await api.updateBusiness(existing.id, payload)
        : await api.createBusiness(payload);
      onSaved(res.business);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save business.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101827]/60 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="business-form-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-xl my-auto">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h2 id="business-form-title" className="text-lg font-bold text-[#101827]">
              {isEditing ? 'Edit Business Profile' : 'Add New Business'}
            </h2>
            <p className="text-xs text-[#4C586B] mt-0.5">
              {isEditing
                ? `Permanent link /r/${existing?.slug} stays unchanged when you save.`
                : 'A unique permanent customer URL and QR code will be generated automatically.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#8793A5] hover:text-[#101827] hover:bg-[#F5F7FA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="biz-name" className="block text-sm font-medium text-[#101827]">
                Business Name <span className="text-red-600">*</span>
              </label>
              <input
                id="biz-name"
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Harbor Bistro"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="biz-category" className="block text-sm font-medium text-[#101827]">
                Business Category <span className="text-red-600">*</span>
              </label>
              <select
                id="biz-category"
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as BusinessCategory)}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#101827] focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25"
              >
                {BUSINESS_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="biz-desc" className="block text-sm font-medium text-[#101827]">
              Short Description <span className="text-xs font-normal text-[#8793A5]">(Optional)</span>
            </label>
            <textarea
              id="biz-desc"
              rows={2}
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional brief note or location reference (max 300 characters)"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25 resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="biz-google-url" className="block text-sm font-medium text-[#101827]">
              Google Review URL <span className="text-red-600">*</span>
            </label>
            <input
              id="biz-google-url"
              type="url"
              required
              value={googleReviewUrl}
              onChange={(e) => setGoogleReviewUrl(e.target.value)}
              placeholder="https://g.page/r/your-business-id/review"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-xs sm:text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25"
            />
            <p className="text-xs text-[#4C586B]">
              Accepts HTTPS Google Review & Google Maps links (<code className="font-mono">g.page</code>,{' '}
              <code className="font-mono">search.google.com/local/writereview</code>,{' '}
              <code className="font-mono">maps.app.goo.gl</code>,{' '}
              <code className="font-mono">maps.google.com</code>).
            </p>
          </div>

          {/* Unified Business-Specific Keyword Management */}
          <div className="space-y-2.5 pt-3 border-t border-slate-100">
            <div>
              <p className="text-sm font-semibold text-[#101827]">
                Business Keyword Management (English & हिंदी)
              </p>
              <p className="text-xs text-[#4C586B] mt-0.5">
                Customize topics for this business. Changes apply when you save the form.
              </p>
            </div>
            <BusinessKeywordManager
              mode="controlled"
              compact
              businessName={name}
              category={category}
              customKeywords={customKeywords}
              disabledKeywords={disabledKeywords}
              onChange={(next) => {
                setCustomKeywords(next.customKeywords);
                setDisabledKeywords(next.disabledKeywords);
              }}
            />
          </div>

          {/* Optional Connect With Us Links Configuration */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              aria-expanded={connectSectionOpen}
              onClick={() => setConnectSectionOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-3 text-left rounded-xl border border-slate-200 bg-[#F5F7FA]/70 hover:bg-[#F5F7FA] px-4 py-3 transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#101827] inline-flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-[#0E8A9B] shrink-0" />
                  <span>Connect With Us Links</span>
                  <span className="text-xs font-normal text-[#4C586B]">
                    ({getActiveCustomerConnectLinks(connectLinks).length} enabled)
                  </span>
                </p>
                <p className="text-xs text-[#4C586B] mt-0.5">
                  Optional social, contact, and custom links. All disabled by default until you turn
                  them on.
                </p>
              </div>
              {connectSectionOpen ? (
                <ChevronUp className="w-4 h-4 text-[#4C586B] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#4C586B] shrink-0" />
              )}
            </button>

            {connectSectionOpen && (
              <ConnectWithUsManager
                mode="controlled"
                compact
                businessName={name}
                connectLinks={connectLinks}
                onChange={setConnectLinks}
              />
            )}
          </div>

          {/* Active Status Toggle */}
          <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100">
            <div>
              <p className="text-sm font-medium text-[#101827]">Customer Link Status</p>
              <p className="text-xs text-[#4C586B]">
                {active
                  ? 'Active — customers scanning the QR or NFC card can submit feedback.'
                  : 'Inactive — customers will see a professional unavailable message.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={active}
              onClick={() => setActive((prev) => !prev)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                active ? 'bg-[#0E8A9B]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  active ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-[#F5F7FA] text-sm font-medium text-[#101827] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 py-2 rounded-lg bg-[#101827] hover:bg-[#1A253A] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting
                ? isEditing
                  ? 'Saving Changes...'
                  : 'Creating Business...'
                : isEditing
                  ? 'Save Changes'
                  : 'Create Business & Generate Link'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
