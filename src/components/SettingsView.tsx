import { useEffect, useState, type FormEvent } from 'react';
import { Check, Download, Lock, Save, Shield } from 'lucide-react';
import type { PlatformSettings } from '../../shared/constants';
import { api, ApiError } from '../lib/api';

interface SettingsViewProps {
  onSettingsUpdated: (brandName: string, publicAppUrl: string) => void;
}

export function SettingsView({ onSettingsUpdated }: SettingsViewProps) {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [brandName, setBrandName] = useState('TAPNEXX');
  const [tagline, setTagline] = useState('One Tap. Endless Possibilities.');
  const [publicAppUrl, setPublicAppUrl] = useState('');
  const [savingBrand, setSavingBrand] = useState(false);
  const [savedBrandNotice, setSavedBrandNotice] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    let cancelled = false;
    api
      .getSettings()
      .then((res) => {
        if (cancelled) return;
        setSettings(res.settings);
        setBrandName(res.settings.brandName);
        setTagline(res.settings.tagline);
        setPublicAppUrl(res.settings.publicAppUrl);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Unable to load platform settings.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSaveBrandAndUrl = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedBrandNotice(false);
    setSavingBrand(true);
    try {
      const res = await api.updateSettings({
        brandName: brandName.trim(),
        tagline: tagline.trim(),
        publicAppUrl: publicAppUrl.trim(),
      });
      setBrandName(res.brandName);
      setTagline(res.tagline);
      setPublicAppUrl(res.publicAppUrl);
      onSettingsUpdated(res.brandName, res.publicAppUrl);
      setSavedBrandNotice(true);
      window.setTimeout(() => setSavedBrandNotice(false), 3000);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update settings.');
    } finally {
      setSavingBrand(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);
    if (newPassword.length < 8) {
      setPasswordMessage({ type: 'err', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordMessage({ type: 'err', text: 'New passwords do not match.' });
      return;
    }

    setSavingPassword(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordMessage({ type: 'ok', text: 'Administrator password updated.' });
    } catch (err) {
      setPasswordMessage({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Unable to update password.',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDownloadBackup = async () => {
    setBackupNotice(null);
    setDownloadingBackup(true);
    try {
      const { blob, filename } = await api.downloadDatabaseBackup();
      const objectUrl = URL.createObjectURL(blob);
      try {
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = filename;
        link.rel = 'noopener';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      }
      setBackupNotice({
        type: 'ok',
        text: `Verified redacted JSON data export downloaded: ${filename}`,
      });
    } catch (err) {
      setBackupNotice({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Unable to download redacted data export.',
      });
    } finally {
      setDownloadingBackup(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-52 bg-white border border-slate-200 rounded-lg animate-pulse" />
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 text-sm text-red-700">
        {error || 'Unable to load settings.'}
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#101827] tracking-tight">
          Platform Settings
        </h1>
        <p className="text-sm text-[#4C586B] mt-1">
          Configure TAPNEXX brand identity, public link domain, administrator security, and system
          connectivity.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Brand Identity & Public Application URL */}
      <form
        onSubmit={handleSaveBrandAndUrl}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div>
          <h2 className="text-base font-semibold text-[#101827]">
            Brand Identity & Application URL
          </h2>
          <p className="text-xs text-[#4C586B] mt-0.5">
            Universal branding shown across every public customer review page and base domain used
            for QR & NFC links.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="set-brand" className="block text-sm font-medium text-[#101827]">
              Brand Name
            </label>
            <input
              id="set-brand"
              type="text"
              required
              maxLength={60}
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#101827] focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-tagline" className="block text-sm font-medium text-[#101827]">
              Tagline
            </label>
            <input
              id="set-tagline"
              type="text"
              required
              maxLength={120}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#101827] focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="set-url" className="block text-sm font-medium text-[#101827]">
            Public Application URL{' '}
            <span className="text-xs font-normal text-[#8793A5]">(Used for QR & NFC links)</span>
          </label>
          <input
            id="set-url"
            type="url"
            value={publicAppUrl}
            onChange={(e) => setPublicAppUrl(e.target.value)}
            placeholder={settings.detectedOrigin}
            className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-xs sm:text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25"
          />
          <p className="text-xs text-[#4C586B]">
            Detected host: <code className="font-mono text-[#101827]">{settings.detectedOrigin}</code>.
            Leave blank to automatically use the current domain, or enter your custom production
            domain before printing QR codes or encoding NFC cards.
          </p>
        </div>

        <div className="pt-2 flex items-center justify-between gap-4">
          <div className="text-xs font-medium text-emerald-700">
            {savedBrandNotice && (
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                Settings saved
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={savingBrand}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#101827] hover:bg-[#1A253A] text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4 text-[#35C6D9]" />
            {savingBrand ? 'Saving...' : 'Save Brand & URL'}
          </button>
        </div>
      </form>

      {/* Live Infrastructure Status (Read-Only, Never Shows Secrets) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-[#101827]">
            AI, Database & Firebase Status
          </h2>
          <p className="text-xs text-[#4C586B] mt-0.5">
            Live server-side verification. API keys and secrets are strictly kept on the server and
            never transmitted to the browser.
          </p>
        </div>

        <dl className="divide-y divide-slate-100 text-sm">
          <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1">
            <dt className="text-xs font-medium text-[#4C586B]">Gemini AI Engine</dt>
            <dd className="sm:col-span-2 space-y-1">
              <p
                className={`text-sm font-semibold ${
                  settings.aiConfigured ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {settings.aiConfigured
                  ? 'Connected (Server-Side Key Detected)'
                  : 'Needs Server Secret (GEMINI_API_KEY)'}
              </p>
              <p className="text-xs text-[#4C586B]">
                Model: <code className="font-mono text-[#101827]">{settings.aiModel}</code> · Rate
                limit: {settings.rateLimitPerWindow} generations per {settings.rateLimitWindowMinutes}{' '}
                minutes per visitor IP
              </p>
            </dd>
          </div>

          <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1">
            <dt className="text-xs font-medium text-[#4C586B]">Active Database</dt>
            <dd className="sm:col-span-2 space-y-1">
              <p
                className={`text-sm font-semibold ${
                  settings.databaseConnected ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {settings.databaseConnected ? 'Connected' : 'Disconnected'} —{' '}
                {settings.databaseEngine}
              </p>
              <p className="text-xs text-[#4C586B]">
                Stores business profiles, permanent slugs, admin credentials (scrypt-hashed), and
                anonymous daily visit/generation totals.
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  disabled={downloadingBackup || !settings.databaseConnected}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#F5F7FA] hover:bg-slate-200/70 border border-slate-300 text-xs font-semibold text-[#101827] inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#0E8A9B]" />
                  {downloadingBackup
                    ? 'Preparing Redacted JSON Export...'
                    : 'Download Redacted Data Export (JSON)'}
                </button>
                {backupNotice && (
                  <span
                    role={backupNotice.type === 'err' ? 'alert' : 'status'}
                    className={`text-xs font-medium ${
                      backupNotice.type === 'ok' ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {backupNotice.text}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#4C586B] pt-1 leading-relaxed">
                <strong className="text-[#101827]">Redacted Data Export (Not Full Disaster Recovery):</strong>{' '}
                Exports businesses, permanent slugs, usage stats, settings, and non-sensitive admin
                metadata as verified JSON. Admin password hashes, salts, API keys, and server
                secrets are intentionally excluded. For complete disaster recovery on PostgreSQL /
                Supabase (note: Supabase Free does not include automated backups), run scheduled{' '}
                <code className="font-mono text-[#101827]">pg_dump</code> backups or upgrade to a
                plan with automated backups.
              </p>
            </dd>
          </div>

          <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1">
            <dt className="text-xs font-medium text-[#4C586B]">Firebase Connection</dt>
            <dd className="sm:col-span-2 space-y-1">
              <p className="text-sm font-semibold text-[#4C586B]">
                {settings.firebaseConfigured
                  ? 'Connected'
                  : 'Not Configured (Using Local Persistent Server Database)'}
              </p>
              <p className="text-xs text-[#4C586B]">
                Firebase provisioning was skipped during setup. All platform features operate fully
                on the built-in persistent server database without simulated data.
              </p>
            </dd>
          </div>
        </dl>
      </section>

      {/* Admin Profile & Security */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#101827]">Administrator Profile</h2>
            <p className="text-xs text-[#4C586B] mt-0.5">
              Single-operator access control. Public registration is disabled.
            </p>
          </div>
          <Lock className="w-4 h-4 text-[#8793A5] shrink-0" />
        </div>

        <dl className="divide-y divide-slate-100 text-sm">
          <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
            <dt className="text-xs font-medium text-[#4C586B]">Admin Email</dt>
            <dd className="sm:col-span-2 font-medium text-[#101827]">{settings.adminEmail}</dd>
          </div>
          <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
            <dt className="text-xs font-medium text-[#4C586B]">Role</dt>
            <dd className="sm:col-span-2 text-[#101827]">{settings.adminRole}</dd>
          </div>
          <div className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
            <dt className="text-xs font-medium text-[#4C586B]">Authentication Mode</dt>
            <dd className="sm:col-span-2 text-xs text-[#4C586B]">
              {settings.envManagedAuth
                ? 'Managed via server environment variables (ADMIN_EMAIL / ADMIN_PASSWORD)'
                : 'Server-side scrypt salted password hash with signed Bearer session tokens'}
            </dd>
          </div>
        </dl>

        {!settings.envManagedAuth && (
          <form
            onSubmit={handleChangePassword}
            className="pt-4 border-t border-slate-100 space-y-4"
          >
            <h3 className="text-sm font-semibold text-[#101827]">Change Administrator Password</h3>
            {passwordMessage && (
              <div
                className={`rounded-lg px-4 py-2.5 text-xs font-medium border ${
                  passwordMessage.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {passwordMessage.text}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="password"
                required
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9]"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="New password (8+ chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9]"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Confirm new password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9]"
              />
            </div>
            <button
              type="submit"
              disabled={savingPassword}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#F5F7FA] hover:bg-slate-200/70 border border-slate-300 text-xs font-semibold text-[#101827] disabled:opacity-60 cursor-pointer"
            >
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}
      </section>

      {/* Privacy & Google Review Integrity */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#0E8A9B]" />
          <h2 className="text-base font-semibold text-[#101827]">
            Privacy & Review Integrity Policy
          </h2>
        </div>
        <ul className="space-y-2 text-sm text-[#4C586B] leading-relaxed list-disc pl-5">
          <li>
            <strong className="text-[#101827]">Zero Review Text Storage:</strong> Customer-written
            notes and AI-assisted review drafts are processed transiently in memory and are never
            written to the database.
          </li>
          <li>
            <strong className="text-[#101827]">Anonymous Aggregate Counters Only:</strong> Only
            daily total visit counts and AI generation counts are recorded per business.
          </li>
          <li>
            <strong className="text-[#101827]">Equal Access to Google Reviews:</strong> No
            sentiment gating, no star filtering, no automated review posting. Every customer edits
            their own wording and decides whether to paste and submit on Google.
          </li>
        </ul>
      </section>
    </div>
  );
}
