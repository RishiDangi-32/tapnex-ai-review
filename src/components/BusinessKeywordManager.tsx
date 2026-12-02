import { useState, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  getBilingualKeywordsForCategory,
  isHindiKeyword,
  MAX_CUSTOM_KEYWORDS,
  MAX_KEYWORD_LENGTH,
  normalizeKeywordKey,
  validateAndParseKeywordBatch,
  validateEditedKeyword,
  type BusinessCategory,
  type BusinessRecord,
} from '../../shared/constants';
import { api, ApiError } from '../lib/api';

type KeywordViewTab = 'all' | 'en' | 'hi' | 'disabled';

interface BaseProps {
  category: BusinessCategory;
  customKeywords: string[];
  disabledKeywords: string[];
  compact?: boolean;
}

interface DirectModeProps extends BaseProps {
  mode: 'direct';
  businessId: string;
  businessName: string;
  onSaved: (updated: BusinessRecord) => void;
}

interface ControlledModeProps extends BaseProps {
  mode: 'controlled';
  businessName?: string;
  onChange: (next: { customKeywords: string[]; disabledKeywords: string[] }) => void;
}

export type BusinessKeywordManagerProps = DirectModeProps | ControlledModeProps;

export function BusinessKeywordManager(props: BusinessKeywordManagerProps) {
  const { category, customKeywords, disabledKeywords, compact = false } = props;

  const [viewTab, setViewTab] = useState<KeywordViewTab>('all');
  const [keywordInput, setKeywordInput] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [confirmDeleteIndex, setConfirmDeleteIndex] = useState<number | null>(null);

  const [saving, setSaving] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackSuccess, setFeedbackSuccess] = useState('');

  const bilingualDefaults = getBilingualKeywordsForCategory(category);
  const disabledKeySet = new Set(disabledKeywords.map(normalizeKeywordKey));

  const activeDefaults = bilingualDefaults.filter(
    (pair) =>
      !disabledKeySet.has(normalizeKeywordKey(pair.en)) &&
      !disabledKeySet.has(normalizeKeywordKey(pair.hi))
  );
  const disabledDefaults = bilingualDefaults.filter(
    (pair) =>
      disabledKeySet.has(normalizeKeywordKey(pair.en)) ||
      disabledKeySet.has(normalizeKeywordKey(pair.hi))
  );

  // Preserve original array index so inline edit / delete operate on exact index
  const indexedCustom = customKeywords.map((kw, index) => ({
    kw,
    index,
    isHindi: isHindiKeyword(kw),
  }));
  const customEnglish = indexedCustom.filter((item) => !item.isHindi);
  const customHindi = indexedCustom.filter((item) => item.isHindi);

  const commitChange = async (
    nextCustom: string[],
    nextDisabled: string[],
    successMessage: string
  ): Promise<boolean> => {
    setFeedbackError('');

    if (props.mode === 'controlled') {
      props.onChange({ customKeywords: nextCustom, disabledKeywords: nextDisabled });
      setFeedbackSuccess(successMessage);
      return true;
    }

    setSaving(true);
    try {
      const res = await api.updateBusiness(props.businessId, {
        customKeywords: nextCustom,
        disabledKeywords: nextDisabled,
      });
      props.onSaved(res.business);
      setFeedbackSuccess(successMessage);
      return true;
    } catch (err) {
      setFeedbackSuccess('');
      setFeedbackError(
        err instanceof ApiError ? err.message : 'Unable to save keyword changes right now.'
      );
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleAddKeywords = async () => {
    if (saving) return;
    setFeedbackError('');
    setFeedbackSuccess('');

    const parsed = validateAndParseKeywordBatch({
      rawInput: keywordInput,
      existingCustomKeywords: customKeywords,
      category,
      disabledKeywords,
      maxCustom: MAX_CUSTOM_KEYWORDS,
    });

    if (parsed.added.length === 0) {
      const reasons: string[] = [...parsed.errors];
      if (parsed.skippedDuplicates.length > 0) {
        reasons.push(
          `Already exists (duplicate skipped): ${parsed.skippedDuplicates.join(', ')}.`
        );
      }
      setFeedbackError(reasons.join(' '));
      return;
    }

    const nextCustom = [...customKeywords, ...parsed.added];
    const addedSummary =
      parsed.added.length === 1
        ? `Added custom keyword "${parsed.added[0]}".`
        : `Added ${parsed.added.length} custom keywords: ${parsed.added.join(', ')}.`;

    const ok = await commitChange(nextCustom, disabledKeywords, addedSummary);
    if (ok) {
      setKeywordInput('');
      if (parsed.skippedDuplicates.length > 0 || parsed.errors.length > 0) {
        const notes: string[] = [...parsed.errors];
        if (parsed.skippedDuplicates.length > 0) {
          notes.push(`Skipped duplicate(s): ${parsed.skippedDuplicates.join(', ')}.`);
        }
        setFeedbackError(notes.join(' '));
      }
    }
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void handleAddKeywords();
    }
  };

  const startEdit = (index: number, currentValue: string) => {
    setConfirmDeleteIndex(null);
    setEditingIndex(index);
    setEditingValue(currentValue);
    setFeedbackError('');
    setFeedbackSuccess('');
  };

  const handleSaveEdit = async () => {
    if (editingIndex === null || saving) return;
    const oldValue = customKeywords[editingIndex];
    const check = validateEditedKeyword({
      nextValue: editingValue,
      index: editingIndex,
      existingCustomKeywords: customKeywords,
      category,
    });

    if (!check.valid || !check.normalized) {
      setFeedbackError(check.error || 'Enter a valid keyword.');
      return;
    }

    if (check.normalized === oldValue) {
      setEditingIndex(null);
      setEditingValue('');
      return;
    }

    const nextCustom = customKeywords.map((kw, idx) =>
      idx === editingIndex ? check.normalized! : kw
    );
    const ok = await commitChange(
      nextCustom,
      disabledKeywords,
      `Updated keyword "${oldValue}" to "${check.normalized}".`
    );
    if (ok) {
      setEditingIndex(null);
      setEditingValue('');
    }
  };

  const handleConfirmDelete = async (index: number) => {
    if (saving) return;
    const target = customKeywords[index];
    const nextCustom = customKeywords.filter((_, idx) => idx !== index);
    const ok = await commitChange(
      nextCustom,
      disabledKeywords,
      `Deleted custom keyword "${target}".`
    );
    if (ok) {
      setConfirmDeleteIndex(null);
      setEditingIndex(null);
    }
  };

  const handleDisableDefault = async (enLabel: string, hiLabel: string) => {
    if (saving) return;
    const key = normalizeKeywordKey(enLabel);
    if (disabledKeywords.some((item) => normalizeKeywordKey(item) === key)) return;
    const nextDisabled = [...disabledKeywords, enLabel];
    await commitChange(
      customKeywords,
      nextDisabled,
      `Disabled default keyword "${enLabel}" (${hiLabel}) for this business only.`
    );
  };

  const handleEnableDefault = async (enLabel: string, hiLabel: string) => {
    if (saving) return;
    const enKey = normalizeKeywordKey(enLabel);
    const hiKey = normalizeKeywordKey(hiLabel);
    const nextDisabled = disabledKeywords.filter((item) => {
      const k = normalizeKeywordKey(item);
      return k !== enKey && k !== hiKey;
    });
    await commitChange(
      customKeywords,
      nextDisabled,
      `Re-enabled default keyword "${enLabel}" (${hiLabel}) for this business.`
    );
  };

  const handleRestoreAllDefaults = async () => {
    if (saving || disabledDefaults.length === 0) return;
    const categoryKeys = new Set<string>();
    for (const pair of bilingualDefaults) {
      categoryKeys.add(normalizeKeywordKey(pair.en));
      categoryKeys.add(normalizeKeywordKey(pair.hi));
    }
    const nextDisabled = disabledKeywords.filter(
      (item) => !categoryKeys.has(normalizeKeywordKey(item))
    );
    await commitChange(
      customKeywords,
      nextDisabled,
      `Restored all default ${category} keywords for this business.`
    );
  };

  const showEnglish = viewTab === 'all' || viewTab === 'en';
  const showHindi = viewTab === 'all' || viewTab === 'hi';
  const showDisabled = viewTab === 'all' || viewTab === 'disabled';

  const renderCustomChipList = (
    items: Array<{ kw: string; index: number; isHindi: boolean }>,
    emptyText: string
  ) => {
    if (items.length === 0) {
      return <p className="text-xs text-[#8793A5] italic">{emptyText}</p>;
    }

    return (
      <div className="flex flex-wrap gap-2">
        {items.map(({ kw, index }) => {
          const isEditingThis = editingIndex === index;
          const isConfirmingDelete = confirmDeleteIndex === index;

          if (isEditingThis) {
            return (
              <div
                key={`edit-${index}`}
                className="inline-flex items-center gap-1.5 bg-[#F5F7FA] border border-[#35C6D9] rounded-lg px-2 py-1"
              >
                <input
                  type="text"
                  maxLength={MAX_KEYWORD_LENGTH}
                  autoFocus
                  value={editingValue}
                  onChange={(e) => setEditingValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSaveEdit();
                    } else if (e.key === 'Escape') {
                      setEditingIndex(null);
                      setEditingValue('');
                    }
                  }}
                  aria-label="Edit keyword text"
                  className="w-40 sm:w-48 bg-white border border-slate-200 rounded px-2 py-1 text-xs text-[#101827] focus:outline-none focus:border-[#35C6D9]"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveEdit()}
                  aria-label="Save edited keyword"
                  className="min-h-[28px] px-2 rounded bg-[#101827] text-white text-xs font-medium inline-flex items-center gap-1 hover:bg-[#1A253A] disabled:opacity-50 cursor-pointer"
                >
                  <Check className="w-3 h-3 text-[#35C6D9]" />
                  Save
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setEditingIndex(null);
                    setEditingValue('');
                  }}
                  aria-label="Cancel editing"
                  className="p-1 text-[#8793A5] hover:text-[#101827] rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          }

          if (isConfirmingDelete) {
            return (
              <div
                key={`del-${index}`}
                className="inline-flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1 text-xs"
              >
                <span className="font-medium text-red-900">Delete &ldquo;{kw}&rdquo;?</span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleConfirmDelete(index)}
                  className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmDeleteIndex(null)}
                  className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[#101827] font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            );
          }

          return (
            <div
              key={`${kw}-${index}`}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#101827] text-white text-xs font-medium"
            >
              <span>{kw}</span>
              <button
                type="button"
                disabled={saving}
                onClick={() => startEdit(index, kw)}
                aria-label={`Edit ${kw}`}
                title="Edit keyword"
                className="p-1 rounded text-[#8793A5] hover:text-[#35C6D9] transition-colors cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setEditingIndex(null);
                  setConfirmDeleteIndex(index);
                  setFeedbackError('');
                }}
                aria-label={`Delete ${kw}`}
                title="Delete custom keyword"
                className="p-1 rounded text-[#8793A5] hover:text-red-400 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {/* Summary Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          {props.mode === 'direct' && (
            <p className="text-xs font-medium text-[#0E8A9B]">
              {props.businessName} · {category}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4C586B] mt-0.5 tabular-nums">
            <span>
              <strong className="text-[#101827]">{activeDefaults.length}</strong> default (EN + हिंदी)
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-[#101827]">{customEnglish.length}</strong> custom EN
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-[#101827]">{customHindi.length}</strong> custom हिंदी
            </span>
            <span aria-hidden="true">·</span>
            <span className={disabledDefaults.length > 0 ? 'text-amber-700 font-medium' : ''}>
              <strong>{disabledDefaults.length}</strong> disabled
            </span>
          </div>
        </div>

        {/* Language & Status View Tabs */}
        <div
          role="tablist"
          aria-label="Filter keyword sections"
          className="inline-flex flex-wrap items-center p-1 rounded-lg bg-[#F5F7FA] border border-slate-200 self-start sm:self-auto"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'en', label: 'English' },
              { id: 'hi', label: 'हिंदी' },
              { id: 'disabled', label: `Disabled (${disabledDefaults.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={viewTab === tab.id}
              onClick={() => setViewTab(tab.id)}
              className={`min-h-[30px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewTab === tab.id
                  ? 'bg-[#101827] text-white'
                  : 'text-[#4C586B] hover:text-[#101827]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Add Custom Keyword(s) Bar */}
      <div className="bg-[#F5F7FA] border border-slate-200 rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={`kw-add-${props.mode === 'direct' ? props.businessId : 'form'}`}
            className="text-xs font-semibold text-[#101827]"
          >
            Add Custom Keyword(s) — English or हिंदी
          </label>
          <span className="text-[11px] text-[#8793A5] tabular-nums">
            {customKeywords.length}/{MAX_CUSTOM_KEYWORDS} custom
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id={`kw-add-${props.mode === 'direct' ? props.businessId : 'form'}`}
            type="text"
            value={keywordInput}
            disabled={saving}
            onChange={(e) => {
              setKeywordInput(e.target.value);
              if (feedbackError) setFeedbackError('');
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="e.g., Valet parking, होम डिलीवरी, Family seating (comma-separated)"
            className="flex-1 min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25 disabled:opacity-60"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleAddKeywords()}
            className="min-h-[42px] px-4 rounded-lg bg-[#101827] hover:bg-[#1A253A] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 text-[#35C6D9] animate-spin" />
            ) : (
              <Plus className="w-4 h-4 text-[#35C6D9]" />
            )}
            <span>Add Keyword</span>
          </button>
        </div>

        <p className="text-[11px] text-[#4C586B]">
          Separate multiple entries with commas. Hindi Unicode text is automatically sorted under
          Custom हिंदी Keywords. Changes apply only to this business.
        </p>
      </div>

      {/* Confirmation & Validation Banners */}
      {feedbackSuccess && (
        <div
          role="status"
          className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs text-emerald-900"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span className="font-medium">{feedbackSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackSuccess('')}
            aria-label="Dismiss confirmation"
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {feedbackError && (
        <div
          role="alert"
          className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs text-red-700"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{feedbackError}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackError('')}
            aria-label="Dismiss error"
            className="text-red-600 hover:text-red-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* English Keywords Panel */}
      {showEnglish && (
        <div className="border border-slate-200 rounded-xl p-4 space-y-4 bg-white">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#101827]">
              English Keywords
            </h3>
            <span className="text-[11px] text-[#4C586B]">
              {activeDefaults.length} default · {customEnglish.length} custom
            </span>
          </div>

          {/* Available Default English Keywords */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#4C586B]">
              Available Default English Keywords ({category})
            </p>
            {activeDefaults.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {activeDefaults.map((pair) => (
                  <div
                    key={pair.en}
                    className="min-h-[32px] inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg bg-[#F5F7FA] border border-slate-200 text-xs font-medium text-[#101827]"
                  >
                    <span>{pair.en}</span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDisableDefault(pair.en, pair.hi)}
                      title={`Disable "${pair.en}" for this business only`}
                      aria-label={`Disable ${pair.en}`}
                      className="px-1.5 py-0.5 rounded text-[11px] text-[#4C586B] hover:text-amber-800 hover:bg-amber-50 inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <EyeOff className="w-3 h-3" />
                      <span className="hidden sm:inline">Disable</span>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#8793A5] italic">
                All default English keywords are currently disabled for this business.
              </p>
            )}
          </div>

          {/* Custom English Keywords */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <p className="text-xs font-semibold text-[#4C586B]">Custom English Keywords</p>
            {renderCustomChipList(
              customEnglish,
              'No custom English keywords added for this business yet.'
            )}
          </div>
        </div>
      )}

      {/* Hindi Keywords Panel */}
      {showHindi && (
        <div className="border border-slate-200 rounded-xl p-4 space-y-4 bg-white">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#101827]">
              Hindi Keywords · हिंदी कीवर्ड
            </h3>
            <span className="text-[11px] text-[#4C586B]">
              {activeDefaults.length} डिफ़ॉल्ट · {customHindi.length} कस्टम
            </span>
          </div>

          {/* Available Default Hindi Keywords */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#4C586B]">
              Available Default Hindi Keywords ({category})
            </p>
            {activeDefaults.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {activeDefaults.map((pair) => (
                  <div
                    key={pair.hi}
                    className="min-h-[32px] inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg bg-[#F5F7FA] border border-slate-200 text-xs font-medium text-[#101827]"
                  >
                    <span>{pair.hi}</span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDisableDefault(pair.en, pair.hi)}
                      title={`Disable "${pair.hi}" (${pair.en}) for this business only`}
                      aria-label={`Disable ${pair.hi}`}
                      className="px-1.5 py-0.5 rounded text-[11px] text-[#4C586B] hover:text-amber-800 hover:bg-amber-50 inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <EyeOff className="w-3 h-3" />
                      <span className="hidden sm:inline">Disable</span>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#8793A5] italic">
                इस बिज़नेस के लिए सभी डिफ़ॉल्ट हिंदी कीवर्ड अभी बंद (Disabled) हैं।
              </p>
            )}
          </div>

          {/* Custom Hindi Keywords */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <p className="text-xs font-semibold text-[#4C586B]">
              Custom Hindi Keywords (कस्टम हिंदी कीवर्ड)
            </p>
            {renderCustomChipList(
              customHindi,
              'No custom Hindi keywords added yet (type Hindi text above, e.g., होम डिलीवरी).'
            )}
          </div>
        </div>
      )}

      {/* Disabled Default Keywords Section (Strictly Per-Business) */}
      {showDisabled && (
        <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-[#F5F7FA]/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#101827]">
                Disabled Default Keywords ({disabledDefaults.length})
              </h3>
              <p className="text-[11px] text-[#4C586B] mt-0.5">
                Hidden only for this business. Default keywords are never deleted globally and
                other businesses stay unaffected.
              </p>
            </div>
            {disabledDefaults.length > 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleRestoreAllDefaults()}
                className="min-h-[32px] px-3 py-1 rounded-lg bg-white border border-slate-300 hover:border-[#35C6D9] text-xs font-semibold text-[#101827] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#0E8A9B]" />
                Restore All Defaults
              </button>
            )}
          </div>

          {disabledDefaults.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {disabledDefaults.map((pair) => (
                <div
                  key={pair.en}
                  className="min-h-[34px] inline-flex items-center gap-2 pl-3 pr-1.5 py-1 rounded-lg bg-white border border-amber-200 text-xs"
                >
                  <span className="text-[#4C586B] line-through">
                    {pair.en} <span className="text-[#8793A5]">· {pair.hi}</span>
                  </span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleEnableDefault(pair.en, pair.hi)}
                    className="min-h-[26px] px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Re-enable
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#8793A5] italic">
              No default keywords are disabled for this business.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
