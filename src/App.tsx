import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Download,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  IRBProject,
  PIConsentProfile,
  PIRoleFilter,
  ReminderMilestone,
  SummaryFilter,
  ToastMessage,
} from './types/irb';
import {
  createSeedProjects,
  formatShortTimestamp,
  generateNextProtocolCode,
  isExpiringWithinDays,
  loadPIProfileFromLocalStorage,
  loadProjectsFromLocalStorage,
  savePIProfileToLocalStorage,
  saveProjectsToLocalStorage,
  sortProjectsByExpiration,
} from './utils/irbHelpers';
import {
  triggerCsvDownload,
  triggerEmptyCsvTemplateDownload,
} from './utils/csvBackup';
import { googleSignIn, initAuth, logout } from './services/googleWorkspace';
import { SummaryCards, SummaryCounts } from './components/SummaryCards';
import { ProjectTable } from './components/ProjectTable';
import { ProjectFormModal } from './components/ProjectFormModal';
import { ReminderEmailModal } from './components/ReminderEmailModal';
import { SyncBackupModal } from './components/SyncBackupModal';
import { PIConsentView } from './components/PIConsentView';

const STATUS_TABS: Array<{ key: SummaryFilter; label: string }> = [
  { key: 'all', label: 'All Projects' },
  { key: 'Preparation', label: 'Preparation' },
  { key: 'Under Review', label: 'Under Review' },
  { key: 'Approved / Active', label: 'Approved / Active' },
];

const ROLE_TABS: Array<{ key: PIRoleFilter; label: string }> = [
  { key: 'all', label: 'All Roles' },
  { key: 'PI', label: 'PI' },
  { key: 'Co-PI', label: 'Co-PI' },
];

export default function App() {
  const [piProfile, setPiProfile] = useState<PIConsentProfile | null>(() =>
    loadPIProfileFromLocalStorage()
  );
  const [previewWithoutConsent, setPreviewWithoutConsent] = useState(false);
  const [consentModalOpen, setConsentModalOpen] = useState(false);

  const [projects, setProjects] = useState<IRBProject[]>(() =>
    loadProjectsFromLocalStorage()
  );
  const [activeFilter, setActiveFilter] = useState<SummaryFilter>('all');
  const [piRoleFilter, setPiRoleFilter] = useState<PIRoleFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<IRBProject | null>(null);
  const [reminderTarget, setReminderTarget] = useState<{
    projectId: string;
    milestone: ReminderMilestone;
  } | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);

  // Google Workspace Auth state (access token cached strictly in memory inside googleWorkspace.ts)
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isGoogleConnected, setIsGoogleConnected] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (tone: ToastMessage['tone'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, tone, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  // Persist locally on every change
  useEffect(() => {
    saveProjectsToLocalStorage(projects);
  }, [projects]);

  useEffect(() => {
    savePIProfileToLocalStorage(piProfile);
  }, [piProfile]);

  // Initialize Firebase Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (user) => {
        setGoogleUser(user);
        setIsGoogleConnected(true);
      },
      () => {
        setGoogleUser(null);
        setIsGoogleConnected(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    try {
      const result = await googleSignIn();
      setGoogleUser(result.user);
      setIsGoogleConnected(true);
      pushToast(
        'success',
        'Google Workspace connected',
        `Signed in as ${result.user.email || result.user.displayName || 'Google user'}.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.';
      pushToast('error', 'Sign-in unsuccessful', msg);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await logout();
    setGoogleUser(null);
    setIsGoogleConnected(false);
    pushToast('info', 'Signed out of Google Workspace');
  };

  // Summary KPI Counts (includes both Expiring < 60 Days and Expiring < 30 Days)
  const summaryCounts: SummaryCounts = useMemo(() => {
    let approved = 0;
    let expiring60 = 0;
    let expiring30 = 0;
    let underReview = 0;
    let preparation = 0;

    for (const p of projects) {
      if (p.status === 'Approved / Active') {
        approved++;
        if (isExpiringWithinDays(p, 60)) expiring60++;
        if (isExpiringWithinDays(p, 30)) expiring30++;
      } else if (p.status === 'Under Review') {
        underReview++;
      } else if (p.status === 'Preparation') {
        preparation++;
      }
    }

    return { approved, expiring60, expiring30, underReview, preparation };
  }, [projects]);

  // Filtered and Expiration-Date Sorted Projects (closest first by default)
  const displayedProjects = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = projects.filter((p) => {
      if (activeFilter === 'expiring60' && !isExpiringWithinDays(p, 60)) {
        return false;
      }
      if (activeFilter === 'expiring30' && !isExpiringWithinDays(p, 30)) {
        return false;
      }
      if (
        (activeFilter === 'Preparation' ||
          activeFilter === 'Under Review' ||
          activeFilter === 'Approved / Active') &&
        p.status !== activeFilter
      ) {
        return false;
      }

      if (piRoleFilter !== 'all' && p.piRole !== piRoleFilter) {
        return false;
      }

      if (query) {
        const haystack = [
          p.title,
          p.protocolCode,
          p.responsibleName,
          p.responsibleEmail,
          p.piRole,
          p.status,
          p.notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    return sortProjectsByExpiration(filtered, sortDirection);
  }, [projects, activeFilter, piRoleFilter, searchQuery, sortDirection]);

  const activeReminderProject = useMemo(() => {
    if (!reminderTarget) return null;
    return projects.find((p) => p.id === reminderTarget.projectId) ?? null;
  }, [projects, reminderTarget]);

  const suggestedCode = useMemo(
    () => generateNextProtocolCode(projects),
    [projects]
  );

  // PI Registration & Consent Handlers
  const handleConfirmConsent = (
    profile: PIConsentProfile,
    initialDataMode?: 'keep' | 'empty' | 'sample'
  ) => {
    setPiProfile(profile);
    setPreviewWithoutConsent(false);
    setConsentModalOpen(false);

    if (initialDataMode === 'empty') {
      setProjects([]);
      pushToast(
        'success',
        'IRB Tracking enabled',
        `Registered for ${profile.piName}. Ready to add your first IRB project or import CSV.`
      );
    } else if (initialDataMode === 'sample') {
      if (projects.length === 0) {
        setProjects(createSeedProjects());
      }
      pushToast(
        'success',
        'IRB Tracking enabled',
        `Registered for ${profile.piName} with example protocols loaded.`
      );
    } else {
      pushToast(
        'success',
        'PI Registration updated',
        `Consent active for ${profile.piName}.`
      );
    }
  };

  const handleWithdrawConsent = () => {
    setPiProfile(null);
    setConsentModalOpen(false);
    setPreviewWithoutConsent(false);
    pushToast(
      'info',
      'IRB Tracking consent withdrawn',
      'You can re-enroll anytime to resume registering projects.'
    );
  };

  // Gate write/email actions if user is only previewing without PI consent
  const requireConsent = (actionLabel: string): boolean => {
    if (piProfile?.consented) return true;
    setConsentModalOpen(true);
    pushToast(
      'info',
      'PI consent required',
      `Please confirm PI Registration & Consent before ${actionLabel}.`
    );
    return false;
  };

  // CRUD & Reminder Handlers
  const handleSaveProject = (saved: IRBProject) => {
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      if (exists) {
        return prev.map((p) => (p.id === saved.id ? saved : p));
      }
      return [saved, ...prev];
    });
    setFormOpen(false);
    setEditingProject(null);
    pushToast(
      'success',
      editingProject ? 'Project updated' : 'IRB project added',
      `${saved.title} (${saved.protocolCode})`
    );
  };

  const handleDeleteProject = (projectId: string) => {
    const target = projects.find((p) => p.id === projectId);
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    setFormOpen(false);
    setEditingProject(null);
    pushToast(
      'info',
      'Project removed',
      target ? `${target.title} (${target.protocolCode})` : undefined
    );
  };

  const handleMarkReminderSent = (
    projectId: string,
    milestone: ReminderMilestone,
    sentTo: string
  ) => {
    const nowIso = new Date().toISOString();
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== projectId) return p;
        return {
          ...p,
          reminders: {
            ...p.reminders,
            [milestone]: {
              sent: true,
              sentAt: nowIso,
              sentTo: sentTo || p.responsibleEmail || null,
            },
          },
          updatedAt: nowIso,
        };
      })
    );
  };

  const handleResetReminderSent = (
    projectId: string,
    milestone: ReminderMilestone
  ) => {
    const nowIso = new Date().toISOString();
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== projectId) return p;
        return {
          ...p,
          reminders: {
            ...p.reminders,
            [milestone]: { sent: false, sentAt: null, sentTo: null },
          },
          updatedAt: nowIso,
        };
      })
    );
  };

  const handleMergeCsvProjects = (incoming: IRBProject[]) => {
    setProjects((prev) => {
      const byCode = new Map(prev.map((p) => [p.protocolCode.toLowerCase(), p]));
      for (const item of incoming) {
        const key = item.protocolCode.toLowerCase();
        if (byCode.has(key)) {
          const existing = byCode.get(key)!;
          byCode.set(key, { ...item, id: existing.id });
        } else {
          byCode.set(key, item);
        }
      }
      return Array.from(byCode.values());
    });
    pushToast(
      'success',
      'CSV records merged',
      `Merged ${incoming.length} project(s) into your IRB portfolio.`
    );
  };

  const handleResetFilters = () => {
    setActiveFilter('all');
    setPiRoleFilter('all');
    setSearchQuery('');
  };

  const isExpiryWindowFilter =
    activeFilter === 'expiring60' || activeFilter === 'expiring30';

  // First-step PI Registration & Consent Onboarding Screen
  if (!piProfile && !previewWithoutConsent) {
    return (
      <PIConsentView
        mode="onboarding"
        existingProfile={null}
        hasExistingProjects={projects.length > 0}
        onConfirmConsent={handleConfirmConsent}
        onPreviewDemo={() => setPreviewWithoutConsent(true)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Enrollment Banner when previewing before consent */}
      {!piProfile && (
        <div className="border-b border-indigo-200 bg-indigo-50/90">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 text-xs text-indigo-950">
              <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
              <span>
                <strong>Preview Mode:</strong> Principal Investigator registration and consent
                are required before adding projects or sending IRB reminders.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setConsentModalOpen(true)}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap"
            >
              Complete PI Consent
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        {/* Top Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px]">
              IRB Project Overview
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {piProfile ? (
                <>
                  PI: <span className="font-medium text-slate-700">{piProfile.piName}</span>
                  {piProfile.institution ? ` · ${piProfile.institution}` : ''}
                  {' · '}Tracking enabled {formatShortTimestamp(piProfile.consentedAt)}
                </>
              ) : (
                'Manage submissions, renewals, and automated 6-, 3-, and 1-month reminders.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setSyncModalOpen(true)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                isGoogleConnected
                  ? 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50/70'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isGoogleConnected ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <span>Gmail &amp; Drive Active</span>
                </>
              ) : (
                <>
                  <Cloud className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  <span>Drive &amp; CSV Sync</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (!requireConsent('registering a new IRB project')) return;
                setEditingProject(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New IRB Project</span>
            </button>
          </div>
        </header>

        {/* 5-Card Status Summary Strip */}
        <div className="mt-6">
          <SummaryCards
            counts={summaryCounts}
            activeFilter={activeFilter}
            onSelectFilter={setActiveFilter}
          />
        </div>

        {/* Filter & Search Toolbar */}
        <div className="mt-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_TABS.map((tab) => {
              const isSelected = activeFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveFilter(tab.key)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}

            {isExpiryWindowFilter && (
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeFilter === 'expiring30'
                    ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                    : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                <span>
                  {activeFilter === 'expiring30'
                    ? 'Expiring < 30 Days'
                    : 'Expiring < 60 Days'}
                </span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            <div
              className="mx-1 hidden h-5 w-px bg-slate-200 sm:block"
              aria-hidden="true"
            />

            {/* PI / Co-PI Role Filter */}
            <div
              className="inline-flex items-center rounded-lg bg-slate-100/80 p-0.5"
              role="group"
              aria-label="Filter by PI role"
            >
              {ROLE_TABS.map((roleTab) => {
                const active = piRoleFilter === roleTab.key;
                return (
                  <button
                    key={roleTab.key}
                    type="button"
                    onClick={() => setPiRoleFilter(roleTab.key)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {roleTab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search Input */}
          <div className="relative w-full lg:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects, ID, or lead..."
              aria-label="Search IRB projects"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </div>

        {/* Main Expiration-Sorted Table */}
        <main className="mt-5">
          <ProjectTable
            projects={displayedProjects}
            totalCount={projects.length}
            sortDirection={sortDirection}
            onToggleSortDirection={() =>
              setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
            }
            onEditProject={(project) => {
              if (!requireConsent('editing IRB project details')) return;
              setEditingProject(project);
              setFormOpen(true);
            }}
            onOpenReminder={(project, milestone) => {
              if (!requireConsent('sending IRB renewal reminders')) return;
              setReminderTarget({ projectId: project.id, milestone });
            }}
            onResetFilters={handleResetFilters}
            onCreateProject={() => {
              if (!requireConsent('registering a new IRB project')) return;
              setEditingProject(null);
              setFormOpen(true);
            }}
          />
        </main>

        {/* Quiet Footer */}
        <footer className="mt-6 flex flex-col items-start justify-between gap-2 border-t border-slate-200/80 pt-4 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>
            Showing{' '}
            <span className="font-medium text-slate-700 tabular-nums-mono">
              {displayedProjects.length}
            </span>{' '}
            of{' '}
            <span className="font-medium text-slate-700 tabular-nums-mono">
              {projects.length}
            </span>{' '}
            projects · Sorted by{' '}
            {sortDirection === 'asc'
              ? 'Expiration Date (closest first)'
              : 'Expiration Date (farthest first)'}{' '}
            · Auto-saved locally
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setConsentModalOpen(true)}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition-colors hover:text-indigo-600"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              PI Consent &amp; Registration
            </button>
            <button
              type="button"
              onClick={() => {
                const file = triggerEmptyCsvTemplateDownload();
                pushToast(
                  'success',
                  'Empty CSV template downloaded',
                  `${file} — ready to fill and import.`
                );
              }}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition-colors hover:text-indigo-600"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Empty CSV Template
            </button>
            <button
              type="button"
              onClick={() => {
                const file = triggerCsvDownload(projects);
                pushToast('success', 'CSV backup downloaded', file);
              }}
              disabled={projects.length === 0}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition-colors hover:text-indigo-600 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => setSyncModalOpen(true)}
              className="font-medium text-slate-600 transition-colors hover:text-indigo-600"
            >
              Google Drive &amp; Import Backup
            </button>
          </div>
        </footer>
      </div>

      {/* PI Registration & Consent Modal */}
      {consentModalOpen && (
        <PIConsentView
          mode="modal"
          existingProfile={piProfile}
          hasExistingProjects={projects.length > 0}
          onConfirmConsent={handleConfirmConsent}
          onWithdrawConsent={handleWithdrawConsent}
          onClose={() => setConsentModalOpen(false)}
        />
      )}

      {/* Add / Edit Project Modal */}
      <ProjectFormModal
        isOpen={formOpen}
        editingProject={editingProject}
        suggestedCode={suggestedCode}
        onClose={() => {
          setFormOpen(false);
          setEditingProject(null);
        }}
        onSave={handleSaveProject}
        onDelete={handleDeleteProject}
      />

      {/* Gmail Reminder Confirmation Modal */}
      <ReminderEmailModal
        isOpen={Boolean(reminderTarget && activeReminderProject)}
        project={activeReminderProject}
        milestone={reminderTarget?.milestone ?? null}
        defaultCcEmail={piProfile?.piEmail ?? null}
        isGoogleConnected={isGoogleConnected}
        googleEmail={googleUser?.email ?? null}
        isSigningIn={isSigningIn}
        onGoogleSignIn={handleGoogleSignIn}
        onClose={() => setReminderTarget(null)}
        onMarkSent={handleMarkReminderSent}
        onResetSent={handleResetReminderSent}
        onNotify={pushToast}
      />

      {/* Google Drive Sync & CSV Backup Modal */}
      <SyncBackupModal
        isOpen={syncModalOpen}
        projects={projects}
        piProfile={piProfile}
        isGoogleConnected={isGoogleConnected}
        googleUserName={googleUser?.displayName ?? null}
        googleEmail={googleUser?.email ?? null}
        isSigningIn={isSigningIn}
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleSignOut={handleGoogleSignOut}
        onReplaceProjects={(nextProjects) => setProjects(nextProjects)}
        onRestorePIProfile={(restoredProfile) => {
          setPiProfile(restoredProfile);
          setPreviewWithoutConsent(false);
        }}
        onMergeProjects={handleMergeCsvProjects}
        onRestoreSampleData={() => {
          setProjects(createSeedProjects());
          pushToast('info', 'Loaded 6 example IRB protocols');
        }}
        onClearAllProjects={() => {
          setProjects([]);
          pushToast('info', 'Cleared local IRB projects');
        }}
        onNotify={pushToast}
        onClose={() => setSyncModalOpen(false)}
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-start justify-between gap-3 rounded-xl border bg-white px-4 py-3 shadow-lg ${
                toast.tone === 'error'
                  ? 'border-red-200'
                  : toast.tone === 'success'
                  ? 'border-emerald-200'
                  : 'border-slate-200'
              }`}
            >
              <div className="min-w-0">
                <p
                  className={`text-sm font-semibold ${
                    toast.tone === 'error'
                      ? 'text-red-800'
                      : toast.tone === 'success'
                      ? 'text-emerald-800'
                      : 'text-slate-900'
                  }`}
                >
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-slate-600">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  setToasts((prev) => prev.filter((item) => item.id !== toast.id))
                }
                aria-label="Dismiss notification"
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
