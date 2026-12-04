import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  HardDrive,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { PIConsentProfile } from '../types/irb';
import { CURRENT_CONSENT_VERSION } from '../utils/irbHelpers';
import {
  createPIProfileDoc,
  extractDisplayUsername,
  loginPIWithGoogleAccount,
  logoutPIAccount,
  mapAuthError,
} from '../services/firebaseClient';
import { GoogleSignInButton } from './GoogleSignInButton';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useLanguage } from '../i18n/LanguageContext';

interface PIAuthPortalProps {
  /** When a PI signed in with Google for the first time and needs to complete registration & consent */
  pendingProfileUser: User | null;
  onAuthenticated: (
    user: User,
    profile: PIConsentProfile,
    seedSampleProjects: boolean
  ) => Promise<void>;
  onLoginSuccess: () => void;
}

export function PIAuthPortal({
  pendingProfileUser,
  onAuthenticated,
  onLoginSuccess,
}: PIAuthPortalProps) {
  const { t } = useLanguage();

  // First-time PI registration & consent fields
  const [piName, setPiName] = useState('');
  const [piEmail, setPiEmail] = useState('');
  const [institution, setInstitution] = useState('');
  const [agreeMetadata, setAgreeMetadata] = useState(false);
  const [agreeReminders, setAgreeReminders] = useState(false);
  const [agreeStorage, setAgreeStorage] = useState(false);
  const [startWithSamples, setStartWithSamples] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (pendingProfileUser) {
      setPiName(pendingProfileUser.displayName ?? '');
      setPiEmail(pendingProfileUser.email ?? '');
      setError(null);
    }
  }, [pendingProfileUser]);

  const allConsentsChecked = agreeMetadata && agreeReminders && agreeStorage;

  const handleGoogleContinue = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      await loginPIWithGoogleAccount();
      onLoginSuccess();
    } catch (err) {
      const mapped = mapAuthError(err);
      setError(mapped.message);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingProfileUser) return;
    setError(null);

    const trimmedName = piName.trim();
    const trimmedEmail = piEmail.trim();

    if (!trimmedName) {
      setError(t.portal.errPiNameRequired);
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(t.portal.errInvalidEmail);
      return;
    }
    if (!allConsentsChecked) {
      setError(t.portal.errAllConsentsRequired);
      return;
    }

    setSubmitting(true);
    try {
      const username = extractDisplayUsername(
        pendingProfileUser.email,
        pendingProfileUser.uid
      );

      const profile: PIConsentProfile = {
        ownerId: pendingProfileUser.uid,
        username,
        piName: trimmedName.slice(0, 160),
        piEmail: trimmedEmail.slice(0, 254),
        institution: institution.trim().slice(0, 200),
        consented: true,
        consentedAt: new Date().toISOString(),
        consentVersion: CURRENT_CONSENT_VERSION,
      };
      await createPIProfileDoc(pendingProfileUser.uid, profile);
      await onAuthenticated(pendingProfileUser, profile, startWithSamples);
    } catch (err) {
      const mapped = mapAuthError(err);
      setError(mapped.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10">
      {/* Top-right Language Switcher */}
      <div className="fixed top-4 right-4 z-30 sm:top-6 sm:right-6">
        <LanguageSwitcher className="shadow-xs" />
      </div>

      {/* Institutional Header */}
      <div className="mb-6 mt-8 max-w-xl text-center sm:mt-0">
        <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
          {t.appTitle}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {pendingProfileUser ? t.portal.headingPending : t.portal.heading}
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">{t.portal.subtitle}</p>
      </div>

      {/* Main Card */}
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="p-6 sm:p-7">
          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          {!pendingProfileUser ? (
            /* STEP 1: VISUAL WORKFLOW INFOGRAPHIC + GOOGLE SIGN-IN */
            <div className="space-y-6">
              {/* 3-Step Visual Infographic */}
              <div
                aria-label="How it works"
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-5"
              >
                <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
                  {/* Step 1 */}
                  <div className="flex flex-col items-center text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-600 shadow-2xs">
                      <UserCheck className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <p className="mt-2.5 text-xs font-semibold text-slate-900">
                      {t.portal.step1Title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {t.portal.step1Sub}
                    </p>
                  </div>

                  {/* Connector 1 -> 2 */}
                  <div
                    className="hidden items-center justify-center text-slate-300 sm:flex"
                    aria-hidden="true"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </div>

                  {/* Step 2 */}
                  <div className="flex flex-col items-center text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-600 shadow-2xs">
                      <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <p className="mt-2.5 text-xs font-semibold text-slate-900">
                      {t.portal.step2Title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {t.portal.step2Sub}
                    </p>
                  </div>

                  {/* Connector 2 -> 3 */}
                  <div
                    className="hidden items-center justify-center text-slate-300 sm:flex"
                    aria-hidden="true"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </div>

                  {/* Step 3 */}
                  <div className="flex flex-col items-center text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600 shadow-2xs">
                      <Lock className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <p className="mt-2.5 text-xs font-semibold text-slate-900">
                      {t.portal.step3Title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {t.portal.step3Sub}
                    </p>
                  </div>
                </div>

                {/* Compact Capability Strip */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-slate-200/70 pt-3.5 text-[11px] font-medium text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                    {t.portal.badgeIsolated}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                    {t.portal.badgeAlerts}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <HardDrive className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    {t.portal.badgeBackup}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <GoogleSignInButton
                  onClick={handleGoogleContinue}
                  disabled={googleLoading}
                  label={
                    googleLoading
                      ? t.portal.openingGoogle
                      : t.portal.signInWithGoogle
                  }
                  className="w-full"
                />
              </div>
            </div>
          ) : (
            /* STEP 2: FIRST-TIME PI REGISTRATION & INFORMED CONSENT */
            <form onSubmit={handleCompleteRegistration} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-950">
                <span>
                  {t.portal.signedInAsPrefix}
                  <strong>
                    {pendingProfileUser.email || pendingProfileUser.displayName}
                  </strong>
                  {t.portal.signedInAsSuffix}
                </span>
                <button
                  type="button"
                  onClick={() => void logoutPIAccount()}
                  className="font-semibold text-indigo-700 underline-offset-2 hover:underline"
                >
                  {t.portal.switchAccount}
                </button>
              </div>

              {/* PI Details */}
              <div className="space-y-3.5">
                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  {t.portal.section1Details}
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-pi-name"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      {t.portal.piFullName} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="reg-pi-name"
                      type="text"
                      value={piName}
                      onChange={(e) => setPiName(e.target.value)}
                      placeholder={t.portal.piFullNamePlaceholder}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                      required
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-pi-email"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      {t.portal.piEmail}{' '}
                      <span className="font-normal text-slate-400">
                        {t.portal.piEmailHint}
                      </span>
                    </label>
                    <input
                      id="reg-pi-email"
                      type="email"
                      value={piEmail}
                      onChange={(e) => setPiEmail(e.target.value)}
                      placeholder={t.portal.piEmailPlaceholder}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-institution"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    {t.portal.institution}{' '}
                    <span className="font-normal text-slate-400">{t.optional}</span>
                  </label>
                  <input
                    id="reg-institution"
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder={t.portal.institutionPlaceholder}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              </div>

              {/* Informed Consent */}
              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  {t.portal.section2Consent}
                </p>

                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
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
                  <span className="text-xs leading-relaxed text-slate-600">
                    <strong className="inline-flex items-center gap-1 text-slate-900">
                      <ClipboardCheck className="h-3.5 w-3.5 text-indigo-600" />
                      {t.portal.consent1Title}
                    </strong>{' '}
                    {t.portal.consent1Body}
                  </span>
                </label>

                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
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
                  <span className="text-xs leading-relaxed text-slate-600">
                    <strong className="inline-flex items-center gap-1 text-slate-900">
                      <Mail className="h-3.5 w-3.5 text-indigo-600" />
                      {t.portal.consent2Title}
                    </strong>{' '}
                    {t.portal.consent2Body}
                  </span>
                </label>

                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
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
                  <span className="text-xs leading-relaxed text-slate-600">
                    <strong className="inline-flex items-center gap-1 text-slate-900">
                      <FileSpreadsheet className="h-3.5 w-3.5 text-indigo-600" />
                      {t.portal.consent3Title}
                    </strong>{' '}
                    {t.portal.consent3Body}
                  </span>
                </label>
              </div>

              {/* Starting Portfolio Option */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs">
                <span className="font-medium text-slate-700">
                  {t.portal.startingPortfolio}
                </span>
                <div className="flex items-center gap-3">
                  <label className="flex cursor-pointer items-center gap-1.5 text-slate-700">
                    <input
                      type="radio"
                      name="seedMode"
                      checked={!startWithSamples}
                      onChange={() => setStartWithSamples(false)}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    {t.portal.emptyWorkspace}
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 text-slate-700">
                    <input
                      type="radio"
                      name="seedMode"
                      checked={startWithSamples}
                      onChange={() => setStartWithSamples(true)}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    {t.portal.includeSamples}
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !allConsentsChecked || !piName.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t.portal.creatingWorkspace}
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {t.portal.confirmAndOpen}
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>

      <p className="mt-5 flex items-center gap-1.5 text-xs text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        {t.portal.footerSecurity}
      </p>
    </div>
  );
}
