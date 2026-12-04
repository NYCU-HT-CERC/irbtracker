import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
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
      setError('Please enter the Principal Investigator full name.');
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid institutional email address.');
      return;
    }
    if (!allConsentsChecked) {
      setError(
        'Please confirm all three IRB tracking consent statements before continuing.'
      );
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10">
      {/* Institutional Header */}
      <div className="mb-6 max-w-xl text-center">
        <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
          IRB Project Overview
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {pendingProfileUser
            ? 'Complete PI Registration & Consent'
            : 'Principal Investigator Portal'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Track IRB submissions, monitor approval and expiration timelines, and send
          6-, 3-, and 1-month renewal reminders to your research team in one private
          workspace.
        </p>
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
            /* STEP 1: SIGN IN OR REGISTER VIA GOOGLE */
            <div className="space-y-6">
              <div className="space-y-3">
                <div className="flex items-start gap-3 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5">
                  <UserPlus className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <div className="text-xs leading-relaxed text-slate-600">
                    <p className="font-semibold text-slate-900">
                      First-Time PI Registration
                    </p>
                    <p className="mt-0.5">
                      Sign in with your Google account, confirm your PI profile and
                      IRB tracking consent once, and start managing your protocols.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <div className="text-xs leading-relaxed text-slate-600">
                    <p className="font-semibold text-slate-900">
                      Private Per-PI Access
                    </p>
                    <p className="mt-0.5">
                      Returning PIs go straight to their own dashboard. Other PIs
                      cannot view or modify your IRB protocols, and another PI can
                      register anytime by signing out and choosing their account.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-1">
                <GoogleSignInButton
                  onClick={handleGoogleContinue}
                  disabled={googleLoading}
                  label={
                    googleLoading
                      ? 'Opening Google Sign-In...'
                      : 'Sign In or Register with Google'
                  }
                  className="w-full"
                />
                <p className="text-center text-xs text-slate-400">
                  Works immediately for new and returning Principal Investigators.
                </p>
              </div>
            </div>
          ) : (
            /* STEP 2: FIRST-TIME PI REGISTRATION & INFORMED CONSENT */
            <form onSubmit={handleCompleteRegistration} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-950">
                <span>
                  Signed in as{' '}
                  <strong>
                    {pendingProfileUser.email || pendingProfileUser.displayName}
                  </strong>
                  . Complete your PI details and consent below to initialize your
                  private workspace.
                </span>
                <button
                  type="button"
                  onClick={() => void logoutPIAccount()}
                  className="font-semibold text-indigo-700 underline-offset-2 hover:underline"
                >
                  Switch Account
                </button>
              </div>

              {/* PI Details */}
              <div className="space-y-3.5">
                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  1. Principal Investigator Details
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-pi-name"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      PI Full Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="reg-pi-name"
                      type="text"
                      value={piName}
                      onChange={(e) => setPiName(e.target.value)}
                      placeholder="e.g., Prof. Alice Smith"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                      required
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-pi-email"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Institutional Email{' '}
                      <span className="font-normal text-slate-400">(optional, for CC)</span>
                    </label>
                    <input
                      id="reg-pi-email"
                      type="email"
                      value={piEmail}
                      onChange={(e) => setPiEmail(e.target.value)}
                      placeholder="alice@university.edu"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-institution"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Department / Research Group{' '}
                    <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="reg-institution"
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="e.g., Department of Clinical & Translational Sciences"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              </div>

              {/* Informed Consent */}
              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  2. Informed Consent for IRB Information Tracking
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
                      IRB Protocol Metadata:
                    </strong>{' '}
                    I consent to provide administrative IRB protocol details (titles,
                    IDs, PI/Co-PI roles, status, expiration dates, and coordinator
                    contacts) for private portfolio tracking.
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
                      6-, 3-, and 1-Month Renewal Alerts:
                    </strong>{' '}
                    I authorize tracking renewal timelines and preparing advance
                    reminder emails (sent via Gmail only after explicit confirmation).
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
                      Private Cloud Isolation &amp; Non-PHI Boundary:
                    </strong>{' '}
                    I understand my IRB records are strictly isolated to my account
                    and I will not store patient/participant health information (PHI)
                    here.
                  </span>
                </label>
              </div>

              {/* Starting Portfolio Option */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs">
                <span className="font-medium text-slate-700">Starting portfolio:</span>
                <div className="flex items-center gap-3">
                  <label className="flex cursor-pointer items-center gap-1.5 text-slate-700">
                    <input
                      type="radio"
                      name="seedMode"
                      checked={!startWithSamples}
                      onChange={() => setStartWithSamples(false)}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    Empty workspace (recommended)
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 text-slate-700">
                    <input
                      type="radio"
                      name="seedMode"
                      checked={startWithSamples}
                      onChange={() => setStartWithSamples(true)}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    Include 6 sample protocols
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
                    Creating Private PI Workspace...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Confirm Consent &amp; Open My Workspace
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>

      <p className="mt-5 flex items-center gap-1.5 text-xs text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        Per-PI access isolation enforced by Cloud Firestore security rules
      </p>
    </div>
  );
}
