import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Edit3,
  Eye,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  CUSTOM_LINK_ICONS,
  MAX_CUSTOM_CONNECT_LINKS,
  STANDARD_CONNECT_META,
  createDefaultConnectLinks,
  getActiveCustomerConnectLinks,
  parseStoredConnectLinks,
  validateConnectLinksPayload,
  validateCustomConnectUrl,
  validateStandardConnectValue,
  type ConnectLinksConfig,
  type CustomConnectLink,
  type CustomLinkIconId,
  type StandardConnectKey,
} from '../../shared/connectLinks';
import type { BusinessRecord } from '../../shared/constants';
import { api, ApiError } from '../lib/api';
import {
  CUSTOM_ICON_LABELS,
  ConnectLinkIcon,
  ConnectWithUsSection,
  getConnectIconTone,
} from './ConnectWithUsSection';

interface ConnectWithUsManagerProps {
  mode: 'direct' | 'controlled';
  businessId?: string;
  businessName: string;
  connectLinks?: ConnectLinksConfig;
  compact?: boolean;
  onSaved?: (business: BusinessRecord) => void;
  onChange?: (next: ConnectLinksConfig) => void;
}

function cloneConfig(cfg?: ConnectLinksConfig): ConnectLinksConfig {
  const safe = cfg ? parseStoredConnectLinks(cfg) : createDefaultConnectLinks();
  return {
    whatsapp: { ...safe.whatsapp },
    instagram: { ...safe.instagram },
    facebook: { ...safe.facebook },
    youtube: { ...safe.youtube },
    phone: { ...safe.phone },
    website: { ...safe.website },
    googleMaps: { ...safe.googleMaps },
    email: { ...safe.email },
    customLinks: safe.customLinks.map((c) => ({ ...c })),
  };
}

function configsEqual(a: ConnectLinksConfig, b: ConnectLinksConfig): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function ConnectWithUsManager({
  mode,
  businessId,
  businessName,
  connectLinks,
  compact = false,
  onSaved,
  onChange,
}: ConnectWithUsManagerProps) {
  const [draft, setDraft] = useState<ConnectLinksConfig>(() => cloneConfig(connectLinks));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Add Custom Link state (explicitly disabled by default so admins enable deliberately)
  const [newCustomTitle, setNewCustomTitle] = useState('');
  const [newCustomUrl, setNewCustomUrl] = useState('');
  const [newCustomIcon, setNewCustomIcon] = useState<CustomLinkIconId>('link');
  const [newCustomEnabled, setNewCustomEnabled] = useState(false);
  const [customFormError, setCustomFormError] = useState('');

  // Inline Edit Custom Link state
  const [editingCustomId, setEditingCustomId] = useState<string | null>(null);
  const [editCustomTitle, setEditCustomTitle] = useState('');
  const [editCustomUrl, setEditCustomUrl] = useState('');
  const [editCustomIcon, setEditCustomIcon] = useState<CustomLinkIconId>('link');
  const [editCustomError, setEditCustomError] = useState('');

  // Inline delete confirm for custom link
  const [confirmDeleteCustomId, setConfirmDeleteCustomId] = useState<string | null>(null);

  const inputRefs = useRef<Partial<Record<StandardConnectKey, HTMLInputElement | null>>>({});

  // Keep draft synced when switching businesses or receiving freshly saved props
  const propSnapshot = JSON.stringify(connectLinks ?? createDefaultConnectLinks());
  useEffect(() => {
    setDraft(cloneConfig(connectLinks));
    setError('');
    setCustomFormError('');
    setEditingCustomId(null);
    setConfirmDeleteCustomId(null);
  }, [businessId, propSnapshot]);

  const savedBaseline = cloneConfig(connectLinks);
  const hasUnsavedChanges = mode === 'direct' && !configsEqual(draft, savedBaseline);
  const activeCount = getActiveCustomerConnectLinks(draft).length;

  const showSuccess = (msg: string) => {
    setError('');
    setFeedback(msg);
  };

  const persistDirect = async (nextConfig: ConnectLinksConfig, successMessage: string) => {
    if (mode !== 'direct' || !businessId) return;
    const validation = validateConnectLinksPayload(nextConfig);
    if (!validation.valid || !validation.config) {
      setError(validation.error || 'Please fix invalid Connect With Us links before saving.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const res = await api.updateBusiness(businessId, {
        connectLinks: validation.config,
      });
      setDraft(cloneConfig(res.business.connectLinks));
      onSaved?.(res.business);
      showSuccess(successMessage);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save Connect With Us links.');
    } finally {
      setSaving(false);
    }
  };

  const applyConfig = (
    nextConfig: ConnectLinksConfig,
    options?: { persistIfValid?: boolean; successMessage?: string }
  ) => {
    setDraft(nextConfig);
    setFeedback('');
    setError('');

    if (mode === 'controlled') {
      onChange?.(nextConfig);
      return;
    }

    if (options?.persistIfValid) {
      const check = validateConnectLinksPayload(nextConfig);
      if (check.valid && check.config) {
        void persistDirect(
          check.config,
          options.successMessage || `Connect With Us links updated for ${businessName}.`
        );
      }
    }
  };

  const handleToggleStandard = (key: StandardConnectKey, label: string) => {
    const current = draft[key];
    const nextEnabled = !current.enabled;
    const nextConfig: ConnectLinksConfig = {
      ...draft,
      [key]: { ...current, enabled: nextEnabled },
    };

    if (nextEnabled && !current.value.trim()) {
      // Allow turning switch on so admin can immediately enter destination, focus input
      applyConfig(nextConfig, { persistIfValid: false });
      window.setTimeout(() => {
        inputRefs.current[key]?.focus();
      }, 20);
      return;
    }

    applyConfig(nextConfig, {
      persistIfValid: true,
      successMessage: nextEnabled
        ? `${label} enabled for ${businessName}.`
        : `${label} hidden from customer page for ${businessName}.`,
    });
  };

  const handleStandardValueChange = (key: StandardConnectKey, value: string) => {
    const current = draft[key];
    const nextConfig: ConnectLinksConfig = {
      ...draft,
      [key]: { ...current, value },
    };
    applyConfig(nextConfig, { persistIfValid: false });
  };

  const handleClearStandard = (key: StandardConnectKey, label: string) => {
    const nextConfig: ConnectLinksConfig = {
      ...draft,
      [key]: { enabled: false, value: '' },
    };
    applyConfig(nextConfig, {
      persistIfValid: true,
      successMessage: `${label} cleared and hidden for ${businessName}.`,
    });
  };

  const handleSaveAllDirect = async () => {
    await persistDirect(draft, `Connect With Us links saved for ${businessName}.`);
  };

  const handleDiscardDirect = () => {
    setDraft(cloneConfig(connectLinks));
    setError('');
    setFeedback('');
  };

  const handleAddCustomLink = () => {
    setCustomFormError('');
    if (draft.customLinks.length >= MAX_CUSTOM_CONNECT_LINKS) {
      setCustomFormError(`Maximum ${MAX_CUSTOM_CONNECT_LINKS} custom links allowed per business.`);
      return;
    }

    const title = newCustomTitle.trim().replace(/\s+/g, ' ');
    if (!title) {
      setCustomFormError('Enter a clear button title (for example, View Menu or Book Now).');
      return;
    }
    if (title.length > 40) {
      setCustomFormError('Custom link title must be 40 characters or fewer.');
      return;
    }

    const urlCheck = validateCustomConnectUrl(newCustomUrl);
    if (!urlCheck.valid || !urlCheck.normalized) {
      setCustomFormError(urlCheck.error || 'Enter a valid HTTP or HTTPS destination URL.');
      return;
    }

    const created: CustomConnectLink = {
      id: `cl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      url: urlCheck.normalized,
      enabled: newCustomEnabled,
      icon: newCustomIcon,
    };

    const nextConfig: ConnectLinksConfig = {
      ...draft,
      customLinks: [...draft.customLinks, created],
    };

    setNewCustomTitle('');
    setNewCustomUrl('');
    setNewCustomIcon('link');
    setNewCustomEnabled(false);

    applyConfig(nextConfig, {
      persistIfValid: true,
      successMessage: created.enabled
        ? `Custom link "${created.title}" added and enabled.`
        : `Custom link "${created.title}" added (hidden until you enable it).`,
    });
  };

  const handleToggleCustomLink = (id: string) => {
    const target = draft.customLinks.find((item) => item.id === id);
    if (!target) return;
    const nextEnabled = !target.enabled;
    const nextConfig: ConnectLinksConfig = {
      ...draft,
      customLinks: draft.customLinks.map((item) =>
        item.id === id ? { ...item, enabled: nextEnabled } : item
      ),
    };
    applyConfig(nextConfig, {
      persistIfValid: true,
      successMessage: nextEnabled
        ? `Custom link "${target.title}" enabled.`
        : `Custom link "${target.title}" hidden from customer page.`,
    });
  };

  const startEditCustomLink = (link: CustomConnectLink) => {
    setEditingCustomId(link.id);
    setEditCustomTitle(link.title);
    setEditCustomUrl(link.url);
    setEditCustomIcon(link.icon);
    setEditCustomError('');
    setConfirmDeleteCustomId(null);
  };

  const handleSaveEditCustomLink = () => {
    if (!editingCustomId) return;
    setEditCustomError('');
    const title = editCustomTitle.trim().replace(/\s+/g, ' ');
    if (!title || title.length > 40) {
      setEditCustomError('Title must be between 1 and 40 characters.');
      return;
    }
    const urlCheck = validateCustomConnectUrl(editCustomUrl);
    if (!urlCheck.valid || !urlCheck.normalized) {
      setEditCustomError(urlCheck.error || 'Enter a valid HTTP or HTTPS URL.');
      return;
    }

    const nextConfig: ConnectLinksConfig = {
      ...draft,
      customLinks: draft.customLinks.map((item) =>
        item.id === editingCustomId
          ? { ...item, title, url: urlCheck.normalized, icon: editCustomIcon }
          : item
      ),
    };

    setEditingCustomId(null);
    applyConfig(nextConfig, {
      persistIfValid: true,
      successMessage: `Custom link "${title}" updated.`,
    });
  };

  const handleDeleteCustomLink = (id: string) => {
    const target = draft.customLinks.find((item) => item.id === id);
    const nextConfig: ConnectLinksConfig = {
      ...draft,
      customLinks: draft.customLinks.filter((item) => item.id !== id),
    };
    setConfirmDeleteCustomId(null);
    if (editingCustomId === id) setEditingCustomId(null);
    applyConfig(nextConfig, {
      persistIfValid: true,
      successMessage: target ? `Custom link "${target.title}" removed.` : 'Custom link removed.',
    });
  };

  return (
    <div className="space-y-5">
      {/* Status Summary Bar */}
      <div className="rounded-xl bg-[#F5F7FA] border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-[#4C586B]">
          <span className="font-semibold text-[#101827]">{activeCount}</span>{' '}
          {activeCount === 1 ? 'link' : 'links'} visible to customers
          {activeCount === 0 && (
            <span className="text-[#8793A5]"> · Section hidden until at least one link is enabled</span>
          )}
        </div>
        {mode === 'direct' && (
          <div className="flex items-center gap-2">
            {hasUnsavedChanges && (
              <button
                type="button"
                disabled={saving}
                onClick={handleDiscardDirect}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-medium text-[#4C586B] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
            <button
              type="button"
              disabled={saving || !hasUnsavedChanges}
              onClick={handleSaveAllDirect}
              className="min-h-[34px] px-3.5 py-1.5 rounded-lg bg-[#101827] hover:bg-[#1A253A] disabled:bg-slate-200 disabled:text-[#8793A5] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Save className="w-3.5 h-3.5 text-[#35C6D9]" />
              {saving ? 'Saving...' : 'Save Connect Links'}
            </button>
          </div>
        )}
      </div>

      {/* Feedback & Error Alerts */}
      {feedback && (
        <div
          role="status"
          className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-medium text-emerald-800"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedback}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback('')}
            aria-label="Dismiss confirmation"
            className="text-emerald-700 hover:text-emerald-950 p-0.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 flex items-start gap-2 text-xs font-medium text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Standard Links List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4C586B]">
            Standard Contact & Social Links
          </h3>
          <span className="text-[11px] text-[#8793A5]">All optional · Off by default</span>
        </div>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white overflow-hidden">
          {STANDARD_CONNECT_META.map((meta) => {
            const entry = draft[meta.key];
            const valCheck = entry.value.trim()
              ? validateStandardConnectValue(meta.key, entry.value)
              : { valid: true, normalized: '', href: '' };
            const needsDestination = entry.enabled && !entry.value.trim();
            const isInvalid = Boolean(entry.value.trim()) && !valCheck.valid;
            const isVisible = entry.enabled && Boolean(entry.value.trim()) && valCheck.valid;

            return (
              <div
                key={meta.key}
                className={`p-3.5 sm:p-4 space-y-2.5 transition-colors ${
                  entry.enabled ? 'bg-white' : 'bg-[#F5F7FA]/45'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${getConnectIconTone(
                        meta.key
                      )}`}
                    >
                      <ConnectLinkIcon standardKey={meta.key} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#101827] leading-tight">
                        {meta.label}
                      </p>
                      <p className="text-[11px] mt-0.5">
                        {isVisible ? (
                          <span className="text-emerald-700 font-medium">
                            Visible on customer page
                          </span>
                        ) : needsDestination ? (
                          <span className="text-amber-700 font-medium">
                            Enabled — enter destination below
                          </span>
                        ) : isInvalid ? (
                          <span className="text-red-600 font-medium">Invalid format</span>
                        ) : (
                          <span className="text-[#8793A5]">Hidden from customers</span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Independent Enable/Disable Switch */}
                  <div className="flex items-center gap-2 shrink-0">
                    {entry.value.trim() && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleClearStandard(meta.key, meta.label)}
                        title={`Clear ${meta.label}`}
                        className="min-h-[32px] px-2 py-1 rounded-md text-[11px] font-medium text-[#4C586B] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={entry.enabled}
                      aria-label={`Enable ${meta.label}`}
                      disabled={saving}
                      onClick={() => handleToggleStandard(meta.key, meta.label)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-60 ${
                        entry.enabled ? 'bg-[#0E8A9B]' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          entry.enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Destination Input */}
                <div className="space-y-1">
                  <input
                    ref={(el) => {
                      inputRefs.current[meta.key] = el;
                    }}
                    type="text"
                    value={entry.value}
                    onChange={(e) => handleStandardValueChange(meta.key, e.target.value)}
                    placeholder={meta.placeholder}
                    aria-label={`${meta.label} destination`}
                    className={`w-full min-h-[40px] rounded-lg border px-3 py-2 text-xs sm:text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:ring-2 transition ${
                      isInvalid || needsDestination
                        ? 'border-red-300 bg-red-50/40 focus:border-red-500 focus:ring-red-200'
                        : 'border-slate-300 bg-white focus:border-[#35C6D9] focus:ring-[#35C6D9]/25'
                    }`}
                  />
                  {isInvalid ? (
                    <p className="text-[11px] text-red-600">{valCheck.error}</p>
                  ) : needsDestination ? (
                    <p className="text-[11px] text-amber-700">
                      Enter a valid {meta.label} destination or switch this option off.
                    </p>
                  ) : (
                    !compact && <p className="text-[11px] text-[#8793A5]">{meta.hint}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Custom Links Section */}
      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4C586B]">
            Custom Links
          </h3>
          <span className="text-[11px] text-[#8793A5] tabular-nums">
            {draft.customLinks.length} / {MAX_CUSTOM_CONNECT_LINKS}
          </span>
        </div>

        {/* Existing Custom Links */}
        {draft.customLinks.length > 0 && (
          <div className="space-y-2">
            {draft.customLinks.map((link) => {
              const isEditingThis = editingCustomId === link.id;
              const isConfirmDelete = confirmDeleteCustomId === link.id;

              if (isEditingThis) {
                return (
                  <div
                    key={link.id}
                    className="rounded-xl border border-[#35C6D9] bg-[#F5F7FA]/70 p-3.5 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        maxLength={40}
                        value={editCustomTitle}
                        onChange={(e) => setEditCustomTitle(e.target.value)}
                        placeholder="Link title (e.g., View Menu)"
                        aria-label="Edit custom link title"
                        className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs sm:text-sm text-[#101827] focus:outline-none focus:border-[#35C6D9]"
                      />
                      <select
                        value={editCustomIcon}
                        onChange={(e) => setEditCustomIcon(e.target.value as CustomLinkIconId)}
                        aria-label="Edit custom link icon"
                        className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs sm:text-sm text-[#101827] focus:outline-none focus:border-[#35C6D9]"
                      >
                        {CUSTOM_LINK_ICONS.map((iconId) => (
                          <option key={iconId} value={iconId}>
                            {CUSTOM_ICON_LABELS[iconId]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="url"
                      value={editCustomUrl}
                      onChange={(e) => setEditCustomUrl(e.target.value)}
                      placeholder="https://yourbusiness.com/menu"
                      aria-label="Edit custom link URL"
                      className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-[#101827] focus:outline-none focus:border-[#35C6D9]"
                    />
                    {editCustomError && (
                      <p className="text-[11px] text-red-600">{editCustomError}</p>
                    )}
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCustomId(null);
                          setEditCustomError('');
                        }}
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-slate-300 text-xs font-medium text-[#4C586B] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveEditCustomLink}
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#101827] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5 text-[#35C6D9]" />
                        Save Link
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={link.id}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg border border-slate-200 bg-[#F5F7FA] text-[#101827] flex items-center justify-center shrink-0">
                      <ConnectLinkIcon customIcon={link.icon} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#101827] truncate">{link.title}</p>
                      <p className="font-mono text-[11px] text-[#4C586B] truncate max-w-[260px] sm:max-w-[340px]">
                        {link.url}
                      </p>
                      <p className="text-[11px] mt-0.5">
                        {link.enabled ? (
                          <span className="text-emerald-700 font-medium">Visible on customer page</span>
                        ) : (
                          <span className="text-[#8793A5]">Hidden from customers</span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 shrink-0">
                    {isConfirmDelete ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCustomId(null)}
                          className="min-h-[32px] px-2.5 py-1 rounded-md border border-slate-300 bg-white text-xs text-[#4C586B] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomLink(link.id)}
                          className="min-h-[32px] px-2.5 py-1 rounded-md bg-red-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Remove
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => startEditCustomLink(link)}
                          title={`Edit ${link.title}`}
                          className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md text-[#4C586B] hover:text-[#101827] hover:bg-[#F5F7FA] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCustomId(link.id)}
                          title={`Remove ${link.title}`}
                          className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md text-[#4C586B] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={link.enabled}
                          aria-label={`Enable custom link ${link.title}`}
                          disabled={saving}
                          onClick={() => handleToggleCustomLink(link.id)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-60 ${
                            link.enabled ? 'bg-[#0E8A9B]' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                              link.enabled ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add New Custom Link Card */}
        {draft.customLinks.length < MAX_CUSTOM_CONNECT_LINKS && (
          <div className="rounded-xl border border-slate-200 bg-[#F5F7FA]/60 p-3.5 sm:p-4 space-y-3">
            <p className="text-xs font-semibold text-[#101827]">Add Custom Link</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                maxLength={40}
                value={newCustomTitle}
                onChange={(e) => {
                  setNewCustomTitle(e.target.value);
                  if (customFormError) setCustomFormError('');
                }}
                placeholder="Title (e.g., View Menu, Book Appointment)"
                aria-label="New custom link title"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9]"
              />
              <select
                value={newCustomIcon}
                onChange={(e) => setNewCustomIcon(e.target.value as CustomLinkIconId)}
                aria-label="New custom link icon"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-[#101827] focus:outline-none focus:border-[#35C6D9]"
              >
                {CUSTOM_LINK_ICONS.map((iconId) => (
                  <option key={iconId} value={iconId}>
                    Icon: {CUSTOM_ICON_LABELS[iconId]}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              value={newCustomUrl}
              onChange={(e) => {
                setNewCustomUrl(e.target.value);
                if (customFormError) setCustomFormError('');
              }}
              placeholder="Destination URL (https://yourbusiness.com/menu)"
              aria-label="New custom link destination URL"
              className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9]"
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <label className="inline-flex items-center gap-2 text-xs text-[#4C586B] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={newCustomEnabled}
                  onChange={(e) => setNewCustomEnabled(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 accent-[#0E8A9B] cursor-pointer"
                />
                <span>Enable on customer page immediately</span>
              </label>

              <button
                type="button"
                disabled={saving}
                onClick={handleAddCustomLink}
                className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#101827] hover:bg-[#1A253A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-[#35C6D9]" />
                Add Custom Link
              </button>
            </div>

            {customFormError && (
              <p role="alert" className="text-xs text-red-600">
                {customFormError}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Live Customer Preview */}
      <div className="space-y-2 pt-2 border-t border-slate-200">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4C586B] inline-flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-[#0E8A9B]" />
            <span>Live Customer Preview</span>
          </p>
          <span className="text-[11px] text-[#8793A5]">
            Only enabled & valid links appear
          </span>
        </div>
        <div className="rounded-xl bg-[#F5F7FA] border border-slate-200 p-3 sm:p-4">
          <ConnectWithUsSection
            businessName={businessName.trim() || 'Your Business'}
            connectLinks={draft}
            preview
          />
        </div>
      </div>

      {/* Bottom Save Bar in Direct Mode when Unsaved */}
      {mode === 'direct' && hasUnsavedChanges && (
        <div className="pt-2 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={handleDiscardDirect}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-[#F5F7FA] text-xs font-medium text-[#101827] cursor-pointer"
          >
            Discard Changes
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAllDirect}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#101827] hover:bg-[#1A253A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5 text-[#35C6D9]" />
            {saving ? 'Saving...' : 'Save Connect Links'}
          </button>
        </div>
      )}
    </div>
  );
}
