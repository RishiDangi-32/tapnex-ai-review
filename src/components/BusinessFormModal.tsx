import { useState, type ChangeEvent, type FormEvent } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, ImagePlus, Info, Link2, MapPin, Trash2, X } from 'lucide-react';
import {
  createDefaultConnectLinks,
  getActiveCustomerConnectLinks,
  validateConnectLinksPayload,
  validateStandardConnectValue,
  type ConnectLinksConfig,
} from '../../shared/connectLinks';
import {
  buildGoogleWriteReviewUrl,
  BUSINESS_CATEGORIES,
  getBilingualKeywordsForCategory,
  isDirectGoogleReviewUrl,
  normalizeKeywordKey,
  validateBusinessImageUrl,
  validateGoogleReviewUrl,
  type BusinessCategory,
  type BusinessRecord,
} from '../../shared/constants';
import { api, ApiError } from '../lib/api';
import { cropImageFileToDataUrl } from '../lib/imageCrop';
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
  const [directionsUrl, setDirectionsUrl] = useState(
    existing?.connectLinks?.googleMaps?.enabled ? existing.connectLinks.googleMaps.value : ''
  );
  const [profilePhotoUrl, setProfilePhotoUrl] = useState(existing?.profilePhotoUrl ?? '');
  const [headerPhotoUrl, setHeaderPhotoUrl] = useState(existing?.headerPhotoUrl ?? '');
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
  const [placeIdHelperOpen, setPlaceIdHelperOpen] = useState(false);
  const [placeIdInput, setPlaceIdInput] = useState('');
  const [placeIdError, setPlaceIdError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const trimmedReviewUrl = googleReviewUrl.trim();
  const parsedReviewUrlCheck = trimmedReviewUrl ? validateGoogleReviewUrl(trimmedReviewUrl) : null;
  const isDirectReviewLink = Boolean(
    parsedReviewUrlCheck?.valid && isDirectGoogleReviewUrl(trimmedReviewUrl)
  );
  const isGeneralMapsLink = Boolean(parsedReviewUrlCheck?.valid && !isDirectReviewLink);

  const handleApplyPlaceId = () => {
    const built = buildGoogleWriteReviewUrl(placeIdInput);
    if (!built.valid || !built.url) {
      setPlaceIdError(built.error || 'Enter a valid Google Place ID.');
      return;
    }
    setPlaceIdError('');
    setGoogleReviewUrl(built.url);
    setPlaceIdInput('');
    setPlaceIdHelperOpen(false);
  };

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

    const directionsCheck = validateStandardConnectValue('googleMaps', directionsUrl);
    if (!directionsCheck.valid) {
      setError(directionsCheck.error || 'Enter a valid Google Maps Directions link.');
      return;
    }

    const mergedConnectLinks: ConnectLinksConfig = {
      ...connectLinks,
      googleMaps: {
        enabled: Boolean(directionsCheck.normalized),
        value: directionsCheck.normalized,
      },
    };

    const connectCheck = validateConnectLinksPayload(mergedConnectLinks);
    if (!connectCheck.valid || !connectCheck.config) {
      setConnectSectionOpen(true);
      setError(connectCheck.error || 'Please fix invalid Connect With Us links before saving.');
      return;
    }

    const profileCheck = validateBusinessImageUrl(profilePhotoUrl);
    if (!profileCheck.valid) {
      setError(profileCheck.error || 'Invalid profile logo photo.');
      return;
    }

    const headerCheck = validateBusinessImageUrl(headerPhotoUrl);
    if (!headerCheck.valid) {
      setError(headerCheck.error || 'Invalid header cover photo.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: trimmedName,
        category,
        description: description.trim(),
        googleReviewUrl: urlCheck.normalized,
        profilePhotoUrl: profileCheck.normalized,
        headerPhotoUrl: headerCheck.normalized,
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

  const handleUploadPhoto = async (
    e: ChangeEvent<HTMLInputElement>,
    kind: 'profile' | 'header'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl =
        kind === 'profile'
          ? await cropImageFileToDataUrl(file, 400, 400, 0.85)
          : await cropImageFileToDataUrl(file, 1000, 320, 0.82);
      if (kind === 'profile') {
        setProfilePhotoUrl(dataUrl);
      } else {
        setHeaderPhotoUrl(dataUrl);
      }
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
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

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="biz-google-url" className="block text-sm font-medium text-[#101827]">
                Google Review URL <span className="text-red-600">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setPlaceIdHelperOpen((prev) => !prev);
                  setPlaceIdError('');
                }}
                className="text-xs font-medium text-[#0E8A9B] hover:underline cursor-pointer"
              >
                {placeIdHelperOpen ? 'Hide Place ID builder' : 'Build from Google Place ID'}
              </button>
            </div>
            <input
              id="biz-google-url"
              type="url"
              required
              value={googleReviewUrl}
              onChange={(e) => setGoogleReviewUrl(e.target.value)}
              placeholder="https://g.page/r/your-business-id/review"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-xs sm:text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25"
            />

            {placeIdHelperOpen && (
              <div className="rounded-lg border border-slate-200 bg-[#F5F7FA] p-3 space-y-2">
                <label htmlFor="biz-place-id" className="block text-xs font-medium text-[#101827]">
                  Paste Google Place ID (e.g. <code className="font-mono">ChIJ...</code>) to
                  generate a direct review link
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="biz-place-id"
                    type="text"
                    value={placeIdInput}
                    onChange={(e) => {
                      setPlaceIdInput(e.target.value);
                      if (placeIdError) setPlaceIdError('');
                    }}
                    placeholder="ChIJN1t_tDeuEmsRUsoyG83frY4"
                    className="flex-1 min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPlaceId}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#101827] hover:bg-[#1A253A] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Use Direct Link
                  </button>
                </div>
                {placeIdError && <p className="text-xs text-red-700">{placeIdError}</p>}
              </div>
            )}

            {isDirectReviewLink && (
              <p className="text-xs text-emerald-700 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Direct review popup link — opens Google&apos;s review box immediately.</span>
              </p>
            )}

            {isGeneralMapsLink && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-start gap-2">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
                <span>
                  This looks like a general Google Maps listing link. Use a direct{' '}
                  <code className="font-mono">https://g.page/r/.../review</code> or{' '}
                  <code className="font-mono">https://search.google.com/local/writereview?placeid=...</code>{' '}
                  link so Google opens the review box directly instead of the Maps profile.
                </span>
              </div>
            )}

            <p className="text-xs text-[#4C586B]">
              <strong>Recommended:</strong> Use a direct review popup link (
              <code className="font-mono">https://g.page/r/.../review</code> or{' '}
              <code className="font-mono">https://search.google.com/local/writereview?placeid=...</code>
              ). Also accepts <code className="font-mono">maps.app.goo.gl</code> and{' '}
              <code className="font-mono">maps.google.com</code>.
            </p>
          </div>

          {/* Google Maps Directions URL */}
          <div className="space-y-1.5">
            <label
              htmlFor="biz-directions-url"
              className="flex items-center gap-1.5 text-sm font-medium text-[#101827]"
            >
              <MapPin className="w-4 h-4 text-[#0E8A9B] shrink-0" />
              <span>
                Google Maps Directions URL{' '}
                <span className="text-xs font-normal text-[#8793A5]">(Optional)</span>
              </span>
            </label>
            <input
              id="biz-directions-url"
              type="text"
              inputMode="url"
              value={directionsUrl}
              onChange={(e) => {
                const val = e.target.value;
                setDirectionsUrl(val);
                setConnectLinks((prev) => ({
                  ...prev,
                  googleMaps: {
                    enabled: Boolean(val.trim()),
                    value: val.trim(),
                  },
                }));
              }}
              placeholder="https://maps.app.goo.gl/..."
              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-xs sm:text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25"
            />
            <p className="text-xs text-[#4C586B]">
              Paste a Google Maps share link (e.g.{' '}
              <code className="font-mono">https://maps.app.goo.gl/...</code>) to show a
              Get Directions box on the customer &amp; preview page.
            </p>
          </div>

          {/* Customer Page Profile & Header Cover Photos */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <div>
              <p className="text-sm font-semibold text-[#101827]">
                Customer Page Photos <span className="text-xs font-normal text-[#8793A5]">(Optional)</span>
              </p>
              <p className="text-xs text-[#4C586B] mt-0.5">
                Customize the round profile photo and wide header cover banner shown on this business&apos;s customer review page.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Profile Logo Photo */}
              <div className="rounded-xl border border-slate-200 bg-[#F5F7FA]/60 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#101827]">Profile Logo (1:1)</span>
                  {profilePhotoUrl && (
                    <button
                      type="button"
                      onClick={() => setProfilePhotoUrl('')}
                      className="text-xs text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full overflow-hidden border border-slate-300 bg-white flex items-center justify-center shrink-0">
                    {profilePhotoUrl ? (
                      <img src={profilePhotoUrl} alt="Profile preview" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-sm font-bold text-[#4C586B]">
                        {(name.trim().charAt(0) || 'B').toUpperCase()}
                      </span>
                    )}
                  </div>
                  <label className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#101827] inline-flex items-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5 text-[#0E8A9B]" />
                    <span>{profilePhotoUrl ? 'Change Photo' : 'Upload Logo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => handleUploadPhoto(e, 'profile')}
                    />
                  </label>
                </div>
              </div>

              {/* Header Cover Banner */}
              <div className="rounded-xl border border-slate-200 bg-[#F5F7FA]/60 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#101827]">Header Cover Pic (Banner)</span>
                  {headerPhotoUrl && (
                    <button
                      type="button"
                      onClick={() => setHeaderPhotoUrl('')}
                      className="text-xs text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-24 h-12 rounded-lg overflow-hidden border border-slate-300 bg-gradient-to-r from-[#001219] via-[#005f73] to-[#0a9396] flex items-center justify-center shrink-0">
                    {headerPhotoUrl && (
                      <img src={headerPhotoUrl} alt="Header banner preview" className="w-full h-full object-cover" />
                    )}
                  </div>
                  <label className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#101827] inline-flex items-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5 text-[#0E8A9B]" />
                    <span>{headerPhotoUrl ? 'Change Banner' : 'Upload Banner'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => handleUploadPhoto(e, 'header')}
                    />
                  </label>
                </div>
              </div>
            </div>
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
                onChange={(next) => {
                  setConnectLinks(next);
                  setDirectionsUrl(next.googleMaps?.enabled ? next.googleMaps.value : '');
                }}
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
