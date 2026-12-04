import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import { PIConsentProfile } from '../types/irb';
import { CURRENT_CONSENT_VERSION, formatShortTimestamp } from '../utils/irbHelpers';
import { useLanguage } from '../i18n/LanguageContext';

interface PIConsentViewProps {
  mode: 'onboarding' | 'modal';
  existingProfile: PIConsentProfile | null;
  hasExistingProjects: boolean;
  onConfirmConsent: (
    profile: PIConsentProfile,
    initialDataMode?: 'keep' | 'empty' | 'sample'
  ) => void;
  onPreviewDemo?: () => void;
  onWithdrawConsent?: () => void;
  onClose?: () => void;
}

export function PIConsentView({
  mode,
  existingProfile,
  hasExistingProjects,
  onConfirmConsent,
  onPreviewDemo,
  onWithdrawConsent,
  onClose,
}: PIConsentViewProps) {
  const { language, t } = useLanguage();

  const [piName, setPiName] = useState(existingProfile?.piName ?? '');
  const [piEmail, setPiEmail] = useState(existingProfile?.piEmail ?? '');
  const [institution, setInstitution] = useState(existingProfile?.institution ?? '');

  const [agreeMetadata, setAgreeMetadata] = useState(Boolean(existingProfile?.consented));
  const [agreeReminders, setAgreeReminders] = useState(Boolean(existingProfile?.consented));
  const [agreeStorage, setAgreeStorage] = useState(Boolean(existingProfile?.consented));

  const [initialDataMode, setInitialDataMode] = useState<'empty' | 'sample'>('empty');
  const [confirmingWithdraw, setConfirmingWithdraw] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPiName(existingProfile?.piName ?? '');
    setPiEmail(existingProfile?.piEmail ?? '');
    setInstitution(existingProfile?.institution ?? '');
    setAgreeMetadata(Boolean(existingProfile?.consented));
    setAgreeReminders(Boolean(existingProfile?.consented));
    setAgreeStorage(Boolean(existingProfile?.consented));
    setConfirmingWithdraw(false);
    setError(null);
  }, [existingProfile, mode]);

  useEffect(() => {
    if (mode !== 'modal' || !onClose) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mode, onClose]);

  const allConsentsChecked = agreeMetadata && agreeReminders && agreeStorage;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = piName.trim();
    const trimmedEmail = piEmail.trim();
    const trimmedInstitution = institution.trim();

    if (!trimmedName) {
      setError(t.consentModal.errPiName);
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(t.consentModal.errPiEmail);
      return;
    }
    if (!allConsentsChecked) {
      setError(t.consentModal.errAllConsents);
      return;
    }

    const profile: PIConsentProfile = {
      ownerId: existingProfile?.ownerId,
      username: existingProfile?.username ?? 'pi-user',
      piName: trimmedName,
      piEmail: trimmedEmail,
      institution: trimmedInstitution,
      consented: true,
      consentedAt: existingProfile?.consentedAt ?? new Date().toISOString(),
      consentVersion: CURRENT_CONSENT_VERSION,
    };

    onConfirmConsent(
      profile,
      mode === 'onboarding' ? initialDataMode : 'keep'
    );
  };

  const cardContent = (
    <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              {existingProfile
                ? t.consentModal.titleExisting
                : t.consentModal.titleNew}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              {existingProfile
                ? t.consentModal.subtitleExisting(
                    formatShortTimestamp(existingProfile.consentedAt, language),
                    existingProfile.consentVersion
                  )
                : t.consentModal.subtitleNew}
            </p>
          </div>
        </div>

        {mode === 'modal' && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit}>
        <div className="max-h-[72vh] space-y-5 overflow-y-auto px-6 py-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {/* PI Details */}
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              {t.consentModal.sectionPiReg}
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pi-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.consentModal.piNameLabel} <span className="text-red-500">*</span>
                </label>
                <input
                  id="pi-name"
                  type="text"
                  value={piName}
                  onChange={(e) => setPiName(e.target.value)}
                  placeholder={t.portal.piFullNamePlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="pi-email"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.consentModal.piEmailLabel}{' '}
                  <span className="font-normal text-slate-400">
                    {t.consentModal.piEmailHint}
                  </span>
                </label>
                <input
                  id="pi-email"
                  type="email"
                  value={piEmail}
                  onChange={(e) => setPiEmail(e.target.value)}
                  placeholder={t.portal.piEmailPlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="pi-institution"
                className="block text-xs font-semibold text-slate-700"
              >
                {t.consentModal.departmentLabel}{' '}
                <span className="font-normal text-slate-400">{t.optional}</span>
              </label>
              <input
                id="pi-institution"
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder={t.portal.institutionPlaceholder}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>
          </div>

          {/* Consent Disclosures */}
          <div className="space-y-3 border-t border-slate-100 pt-5">
            <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              {t.consentModal.sectionConsent}
            </p>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${
                agreeMetadata
                  ? 'border-indigo-200 bg-indigo-50/40'
                  : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
              }`}
            >
              <input
                type="checkbox"
                checked={agreeMetadata}
                onChange={(e) => setAgreeMetadata(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <div className="text-xs leading-relaxed text-slate-600">
                <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <ClipboardCheck className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  {t.consentModal.consent1Title}
                </p>
                <p className="mt-0.5">{t.consentModal.consent1Body}</p>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${
                agreeReminders
                  ? 'border-indigo-200 bg-indigo-50/40'
                  : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
              }`}
            >
              <input
                type="checkbox"
                checked={agreeReminders}
                onChange={(e) => setAgreeReminders(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <div className="text-xs leading-relaxed text-slate-600">
                <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <Mail className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  {t.consentModal.consent2Title}
                </p>
                <p className="mt-0.5">{t.consentModal.consent2Body}</p>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${
                agreeStorage
                  ? 'border-indigo-200 bg-indigo-50/40'
                  : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
              }`}
            >
              <input
                type="checkbox"
                checked={agreeStorage}
                onChange={(e) => setAgreeStorage(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <div className="text-xs leading-relaxed text-slate-600">
                <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  {t.consentModal.consent3Title}
                </p>
                <p className="mt-0.5">{t.consentModal.consent3Body}</p>
              </div>
            </label>
          </div>

          {/* Initial Workspace Option on First Onboarding */}
          {mode === 'onboarding' && (
            <div className="space-y-2.5 border-t border-slate-100 pt-5">
              <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                {t.portal.startingPortfolio}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setInitialDataMode('empty')}
                  className={`rounded-lg border p-3.5 text-left transition-colors ${
                    initialDataMode === 'empty'
                      ? 'border-indigo-600 bg-indigo-50/50'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">
                    {t.portal.emptyWorkspace}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setInitialDataMode('sample')}
                  className={`rounded-lg border p-3.5 text-left transition-colors ${
                    initialDataMode === 'sample'
                      ? 'border-indigo-600 bg-indigo-50/50'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">
                    {hasExistingProjects
                      ? t.portal.includeSamples
                      : t.portal.includeSamples}
                  </p>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-4">
          <div>
            {mode === 'onboarding' && onPreviewDemo && (
              <button
                type="button"
                onClick={onPreviewDemo}
                className="text-xs font-medium text-slate-500 underline-offset-2 transition-colors hover:text-slate-900 hover:underline"
              >
                {t.close}
              </button>
            )}

            {mode === 'modal' && existingProfile && onWithdrawConsent && (
              <>
                {confirmingWithdraw ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onWithdrawConsent}
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                    >
                      {t.delete}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingWithdraw(false)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      {t.cancel}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingWithdraw(true)}
                    className="text-xs font-medium text-red-600 transition-colors hover:text-red-700"
                  >
                    {t.delete}
                  </button>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {mode === 'modal' && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                {t.cancel}
              </button>
            )}
            <button
              type="submit"
              disabled={!allConsentsChecked || !piName.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {existingProfile
                  ? t.consentModal.saveRegistration
                  : t.consentModal.confirmEnable}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );

  if (mode === 'modal') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        onClick={onClose}
      >
        <div className="w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
          {cardContent}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="mb-6 text-center">
        <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
          {t.appTitle}
        </p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          {t.portal.headingPending}
        </h2>
      </div>
      {cardContent}
    </div>
  );
}
