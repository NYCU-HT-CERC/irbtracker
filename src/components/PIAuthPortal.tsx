import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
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
  FIREBASE_AUTH_PROVIDERS_URL,
  loginPIWithGoogleAccount,
  loginPIWithUsernamePassword,
  logoutPIAccount,
  mapAuthError,
  registerPIWithUsernamePassword,
} from '../services/firebaseClient';
import { GoogleSignInButton } from './GoogleSignInButton';

interface PIAuthPortalProps {
  initialTab?: 'login' | 'register';
  /** When a user signed in (e.g. via Google) but hasn't created their PIProfile consent doc yet */
  pendingProfileUser: User | null;
  onAuthenticated: (
    user: User,
    profile: PIConsentProfile,
    seedSampleProjects: boolean
  ) => Promise<void>;
  onLoginSuccess: () => void;
}

export function PIAuthPortal({
  initialTab = 'register',
  pendingProfileUser,
  onAuthenticated,
  onLoginSuccess,
}: PIAuthPortalProps) {
  const [tab, setTab] = useState<'login' | 'register'>(initialTab);

  // Login fields
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Registration & consent fields
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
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
  const [showProviderHelp, setShowProviderHelp] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (pendingProfileUser) {
      setPiName(pendingProfileUser.displayName ?? '');
      setPiEmail(pendingProfileUser.email ?? '');
      setRegUsername(extractDisplayUsername(pendingProfileUser.email));
      setError(null);
      setShowProviderHelp(false);
    }
  }, [pendingProfileUser]);

  const allConsentsChecked = agreeMetadata && agreeReminders && agreeStorage;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setShowProviderHelp(false);

    if (!loginUsername.trim() || !loginPassword) {
      setError('Please enter both your username and password.');
      return;
    }

    setSubmitting(true);
    try {
      await loginPIWithUsernamePassword(loginUsername, loginPassword);
      onLoginSuccess();
    } catch (err) {
      const mapped = mapAuthError(err);
      setError(mapped.message);
      setShowProviderHelp(Boolean(mapped.isProviderDisabled));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setShowProviderHelp(false);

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
        'Please confirm all three IRB tracking consent statements before registering.'
      );
      return;
    }

    // Case 1: Completing profile/consent for a newly signed-in Google PI user
    if (pendingProfileUser) {
      setSubmitting(true);
      try {
        const cleanUsername =
          regUsername
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9._@-]/g, '') ||
          extractDisplayUsername(pendingProfileUser.email);

        const profile: PIConsentProfile = {
          ownerId: pendingProfileUser.uid,
          username: cleanUsername.slice(0, 80),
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
      return;
    }

    // Case 2: New Username + Password PI Registration
    if (!regUsername.trim()) {
      setError('Please choose a username for logging in.');
      return;
    }
    if (regPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const { user, profile } = await registerPIWithUsernamePassword({
        usernameInput: regUsername,
        password: regPassword,
        piName: trimmedName,
        piEmail: trimmedEmail,
        institution: institution.trim(),
      });
      await onAuthenticated(user, profile, startWithSamples);
    } catch (err) {
      const mapped = mapAuthError(err);
      setError(mapped.message);
      setShowProviderHelp(Boolean(mapped.isProviderDisabled));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setShowProviderHelp(false);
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
      <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {/* Mode Switcher Tabs (hidden when completing consent for signed-in Google user) */}
        {!pendingProfileUser && (
          <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50/70">
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError(null);
                setShowProviderHelp(false);
              }}
              className={`flex items-center justify-center gap-2 border-b-2 px-4 py-3.5 text-sm font-semibold transition-colors ${
                tab === 'register'
                  ? 'border-indigo-600 bg-white text-indigo-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Register New PI</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError(null);
                setShowProviderHelp(false);
              }}
              className={`flex items-center justify-center gap-2 border-b-2 px-4 py-3.5 text-sm font-semibold transition-colors ${
                tab === 'login'
                  ? 'border-indigo-600 bg-white text-indigo-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>PI Sign In</span>
            </button>
          </div>
        )}

        <div className="p-6">
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p>{error}</p>
                  {showProviderHelp && (
                    <div className="mt-2.5 rounded-md border border-red-200/80 bg-white p-3 text-xs text-slate-700">
                      <p className="font-semibold text-slate-900">
                        One-time setup to enable Username &amp; Password sign-in:
                      </p>
                      <ol className="mt-1 list-decimal space-y-1 pl-4">
                        <li>Open your Firebase Authentication Sign-in method page.</li>
                        <li>
                          Click <strong>Add new provider → Email/Password</strong>, toggle{' '}
                          <strong>Enable</strong>, and click <strong>Save</strong>.
                        </li>
                      </ol>
                      <a
                        href={FIREBASE_AUTH_PROVIDERS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
                      >
                        Open Firebase Sign-in Method Settings
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SIGN IN TAB */}
          {!pendingProfileUser && tab === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Username (or Email)
                </label>
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="e.g., dr.alice"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={submitting || googleLoading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    Sign In to My IRB Workspace
                  </>
                )}
              </button>

              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-white px-3 text-slate-400">
                    or continue with Google
                  </span>
                </div>
              </div>

              <div className="flex justify-center">
                <GoogleSignInButton
                  onClick={handleGoogleLogin}
                  disabled={submitting || googleLoading}
                  label={googleLoading ? 'Signing in...' : 'Sign in with Google'}
                  className="w-full"
                />
              </div>

              <p className="pt-2 text-center text-xs text-slate-500">
                New Principal Investigator?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setError(null);
                  }}
                  className="font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
                >
                  Register a private PI account
                </button>
              </p>
            </form>
          ) : (
            /* REGISTER NEW PI & CONSENT FORM */
            <form onSubmit={handleRegisterSubmit} className="space-y-5">
              {pendingProfileUser && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-950">
                  <span>
                    Signed in as{' '}
                    <strong>{pendingProfileUser.email || pendingProfileUser.displayName}</strong>.
                    Confirm your PI details and consent below to initialize your private workspace.
                  </span>
                  <button
                    type="button"
                    onClick={() => void logoutPIAccount()}
                    className="font-semibold text-indigo-700 underline-offset-2 hover:underline"
                  >
                    Switch Account
                  </button>
                </div>
              )}

              {/* Step 1: Login Credentials (for username + password registration) */}
              {!pendingProfileUser && (
                <div className="space-y-3.5">
                  <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    1. Create PI Login Credentials
                  </p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="reg-username"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Username <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="reg-username"
                        type="text"
                        autoComplete="username"
                        value={regUsername}
                        onChange={(e) => setRegUsername(e.target.value)}
                        placeholder="e.g., dr.alice"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-password"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Password <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="reg-password"
                        type="password"
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min. 8 characters"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-confirm-password"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Confirm Password <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="reg-confirm-password"
                        type="password"
                        autoComplete="new-password"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                        required
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: PI Registration Details */}
              <div className="space-y-3.5 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  {pendingProfileUser
                    ? '1. Principal Investigator Details'
                    : '2. Principal Investigator Details'}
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

              {/* Step 3: Consent for IRB Tracking */}
              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  {pendingProfileUser
                    ? '2. Informed Consent for IRB Information Tracking'
                    : '3. Informed Consent for IRB Information Tracking'}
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
                    I consent to provide administrative IRB protocol details (titles, IDs,
                    PI/Co-PI roles, status, expiration dates, and coordinator contacts) for
                    private portfolio tracking.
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
                    I authorize tracking renewal timelines and preparing advance reminder
                    emails (sent via Gmail only after explicit confirmation).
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
                    I understand my IRB records are strictly isolated to my account and I
                    will not store patient/participant health information (PHI) here.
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
                    {pendingProfileUser
                      ? 'Confirm Consent & Open My Workspace'
                      : 'Register PI Account & Enable IRB Tracking'}
                  </>
                )}
              </button>

              {!pendingProfileUser && (
                <p className="text-center text-xs text-slate-500">
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setTab('login');
                      setError(null);
                    }}
                    className="font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
                  >
                    Sign in with your username &amp; password
                  </button>
                </p>
              )}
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
