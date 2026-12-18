import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AdminCreatedAccountRecord, ToastMessage } from '../types/irb';
import {
  adminProvisionPIAccount,
  deleteAdminCreatedAccountRecord,
  fetchAdminCreatedAccounts,
  mapAuthError,
} from '../services/firebaseClient';
import { formatShortTimestamp } from '../utils/irbHelpers';
import { useLanguage } from '../i18n/LanguageContext';

interface AdminUserModalProps {
  isOpen: boolean;
  adminUid: string;
  onClose: () => void;
  onNotify: (tone: ToastMessage['tone'], title: string, description?: string) => void;
}

interface OneTimeCredentials {
  piName: string;
  username: string;
  password: string;
}

function generateStrongTempPassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*';
  const all = upper + lower + digits + symbols;

  const pickChar = (charset: string): string => {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return charset[arr[0] % charset.length];
  };

  const chars: string[] = [
    pickChar(upper),
    pickChar(lower),
    pickChar(digits),
    pickChar(symbols),
  ];

  while (chars.length < length) {
    chars.push(pickChar(all));
  }

  // Fisher-Yates shuffle using Web Crypto API
  for (let i = chars.length - 1; i > 0; i--) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    const j = arr[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

export function AdminUserModal({
  isOpen,
  adminUid,
  onClose,
  onNotify,
}: AdminUserModalProps) {
  const { language, t } = useLanguage();

  const [piName, setPiName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [piEmail, setPiEmail] = useState('');
  const [institution, setInstitution] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Kept strictly in ephemeral React state — never persisted to Firestore or localStorage
  const [recentCredentials, setRecentCredentials] =
    useState<OneTimeCredentials | null>(null);
  const [copied, setCopied] = useState(false);

  const [accounts, setAccounts] = useState<AdminCreatedAccountRecord[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [removingUid, setRemovingUid] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      // Immediately scrub any temporary password from memory when modal closes
      setRecentCredentials(null);
      setPassword('');
      setShowPassword(false);
      setCopied(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoadingAccounts(true);
    fetchAdminCreatedAccounts(adminUid)
      .then((list) => {
        if (!cancelled) {
          setAccounts(list);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load admin-created accounts:', err);
          setError(mapAuthError(err).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingAccounts(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, adminUid]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const appLoginUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const handleGeneratePassword = () => {
    setPassword(generateStrongTempPassword(12));
    setShowPassword(true);
    setError(null);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = piName.trim();
    const trimmedIdentifier = identifier.trim();

    if (!trimmedName) {
      setError(t.portal.errPiNameRequired);
      return;
    }
    if (!password) {
      setError(t.portal.errPasswordRequired);
      return;
    }
    if (password.length < 8) {
      setError(t.portal.errPasswordTooShort);
      return;
    }

    setSubmitting(true);
    try {
      const created = await adminProvisionPIAccount(adminUid, {
        identifier: trimmedIdentifier,
        password,
        piName: trimmedName,
        piEmail: piEmail.trim(),
        institution: institution.trim(),
      });

      setAccounts((prev) => [created, ...prev]);
      setRecentCredentials({
        piName: created.piName,
        username: created.username,
        password,
      });
      setCopied(false);

      // Reset form inputs
      setPiName('');
      setIdentifier('');
      setPassword('');
      setShowPassword(false);
      setPiEmail('');
      setInstitution('');

      onNotify(
        'success',
        t.adminModal.toastCreatedTitle,
        t.adminModal.toastCreatedDesc(created.username)
      );
    } catch (err) {
      setError(mapAuthError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCredentials = async () => {
    if (!recentCredentials) return;
    const lines = [
      `${t.appTitle} — ${recentCredentials.piName}`,
      `${t.adminModal.loginUrlLabel} ${appLoginUrl}`,
      `${t.adminModal.usernameValueLabel} ${recentCredentials.username}`,
      `${t.adminModal.passwordValueLabel} ${recentCredentials.password}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      onNotify('success', t.adminModal.toastCopied);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setError(t.reminderModal.errClipboardFailed);
    }
  };

  const handleRemoveEntry = async (accountUid: string) => {
    setRemovingUid(accountUid);
    setError(null);
    try {
      await deleteAdminCreatedAccountRecord(accountUid);
      setAccounts((prev) => prev.filter((item) => item.uid !== accountUid));
      onNotify('info', t.adminModal.toastRemoved);
    } catch (err) {
      setError(mapAuthError(err).message);
    } finally {
      setRemovingUid(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-users-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-indigo-100 bg-indigo-50 text-indigo-600">
              <Users className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="admin-users-modal-title"
                className="text-base font-bold text-slate-900"
              >
                {t.adminModal.title}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                {t.adminModal.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          {/* One-time credentials banner */}
          {recentCredentials && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-900">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                  <p className="text-xs font-semibold">
                    {t.adminModal.createdBannerTitle}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyCredentials()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        {t.adminModal.copied}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        {t.adminModal.copyCredentials}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecentCredentials(null)}
                    className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-50"
                  >
                    {t.adminModal.dismissCredentials}
                  </button>
                </div>
              </div>

              <p className="mt-1.5 text-[11px] text-emerald-800">
                {t.adminModal.createdBannerNote}
              </p>

              <div className="mt-3 space-y-1.5 rounded-lg border border-emerald-200/80 bg-white px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-500">{t.adminModal.loginUrlLabel}</span>
                  <span className="font-mono text-slate-900">{appLoginUrl}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-500">
                    {t.adminModal.usernameValueLabel}
                  </span>
                  <span className="font-mono font-semibold text-slate-900">
                    {recentCredentials.username}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-500">
                    {t.adminModal.passwordValueLabel}
                  </span>
                  <span className="font-mono font-semibold text-slate-900">
                    {recentCredentials.password}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Create PI Account Form */}
          <form
            onSubmit={handleCreateAccount}
            className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4"
          >
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-600 uppercase">
              <UserPlus className="h-3.5 w-3.5 text-indigo-600" />
              <span>{t.adminModal.formTitle}</span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-pi-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.adminModal.piNameLabel}{' '}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  id="admin-pi-name"
                  type="text"
                  value={piName}
                  onChange={(e) => setPiName(e.target.value)}
                  placeholder={t.adminModal.piNamePlaceholder}
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-pi-identifier"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.adminModal.usernameLabel}{' '}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  id="admin-pi-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t.adminModal.usernamePlaceholder}
                  autoComplete="off"
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  {t.portal.identifierHint}
                </p>
              </div>
            </div>

            {/* Password Row */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="admin-pi-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.adminModal.passwordLabel}{' '}
                  <span className="text-red-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={handleGeneratePassword}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-700"
                >
                  <RefreshCw className="h-3 w-3" />
                  {t.adminModal.generatePassword}
                </button>
              </div>
              <div className="relative mt-1.5">
                <KeyRound
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="admin-pi-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.portal.newPasswordPlaceholder}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-10 pl-9 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? t.portal.hidePasswordAria
                      : t.portal.showPasswordAria
                  }
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-pi-email"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.adminModal.contactEmailLabel}{' '}
                  <span className="font-normal text-slate-400">{t.optional}</span>
                </label>
                <input
                  id="admin-pi-email"
                  type="email"
                  value={piEmail}
                  onChange={(e) => setPiEmail(e.target.value)}
                  placeholder={t.portal.piEmailPlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-pi-institution"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.adminModal.institutionLabel}{' '}
                  <span className="font-normal text-slate-400">{t.optional}</span>
                </label>
                <input
                  id="admin-pi-institution"
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder={t.portal.institutionPlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t.adminModal.creatingBtn}
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    {t.adminModal.createBtn}
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Directory of Admin-Created Accounts */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-slate-600 uppercase">
              {t.adminModal.listTitle(accounts.length)}
            </h3>

            {loadingAccounts ? (
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-6 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                <span>{t.adminModal.listLoading}</span>
              </div>
            ) : accounts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                {t.adminModal.listEmpty}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200">
                {accounts.map((acc) => (
                  <div
                    key={acc.uid}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {acc.piName}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                          {acc.username}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {[
                          acc.institution,
                          acc.piEmail,
                          acc.createdAt
                            ? formatShortTimestamp(acc.createdAt, language)
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRemoveEntry(acc.uid)}
                      disabled={removingUid === acc.uid}
                      aria-label={t.adminModal.removeLogAria}
                      title={t.adminModal.removeLogAria}
                      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                    >
                      {removingUid === acc.uid ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-slate-400">
              {t.adminModal.listNote}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-200 bg-slate-50/70 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
}
