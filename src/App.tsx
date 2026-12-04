import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Download,
  Loader2,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  UserPlus,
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
  sortProjectsByExpiration,
} from './utils/irbHelpers';
import {
  triggerCsvDownload,
  triggerEmptyCsvTemplateDownload,
} from './utils/csvBackup';
import {
  batchCreatePIProjects,
  batchMergePIProjects,
  batchReplaceAllPIProjects,
  createPIProjectDoc,
  deletePIProjectDoc,
  fetchPIProfileDoc,
  logoutPIAccount,
  subscribePIAuth,
  subscribeToPIProjects,
  updatePIProfileDoc,
  updatePIProjectDoc,
  updatePIProjectRemindersDoc,
} from './services/firebaseClient';
import {
  googleSignIn as workspaceGoogleSignIn,
  initAuth as initWorkspaceAuth,
  logout as workspaceLogout,
} from './services/googleWorkspace';
import { SummaryCards, SummaryCounts } from './components/SummaryCards';
import { ProjectTable } from './components/ProjectTable';
import { ProjectFormModal } from './components/ProjectFormModal';
import { ReminderEmailModal } from './components/ReminderEmailModal';
import { SyncBackupModal } from './components/SyncBackupModal';
import { PIConsentView } from './components/PIConsentView';
import { PIAuthPortal } from './components/PIAuthPortal';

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
  // Primary PI Auth & Isolated Profile State
  const [authReady, setAuthReady] = useState(false);
  const [piUser, setPiUser] = useState<User | null>(null);
  const [piProfile, setPiProfile] = useState<PIConsentProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [portalInitialTab, setPortalInitialTab] = useState<'login' | 'register'>('register');

  // Isolated Per-PI Projects from Firestore
  const [projects, setProjects] = useState<IRBProject[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);

  // Filters & Sorting
  const [activeFilter, setActiveFilter] = useState<SummaryFilter>('all');
  const [piRoleFilter, setPiRoleFilter] = useState<PIRoleFilter>('all');
  const [responsibleFilter, setResponsibleFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Modals
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<IRBProject | null>(null);
  const [reminderTarget, setReminderTarget] = useState<{
    projectId: string;
    milestone: ReminderMilestone;
  } | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);

  // Secondary Google Workspace OAuth state (isolated for Gmail & Drive only)
  const [workspaceUser, setWorkspaceUser] = useState<User | null>(null);
  const [isGoogleConnected, setIsGoogleConnected] = useState(false);
  const [isSigningInWorkspace, setIsSigningInWorkspace] = useState(false);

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

  // 1. Primary PI Auth Listener
  useEffect(() => {
    const unsubscribe = subscribePIAuth((user) => {
      setPiUser(user);
      setAuthReady(true);
      if (!user) {
        // Immediately clear all in-memory state on sign-out so zero data leaks between PIs
        setPiProfile(null);
        setProjects([]);
        setProjectsLoading(false);
        setProfileLoading(false);
        setFormOpen(false);
        setEditingProject(null);
        setReminderTarget(null);
        setSyncModalOpen(false);
        setConsentModalOpen(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // 2. Load PI Registration Profile whenever authenticated PI changes
  useEffect(() => {
    if (!piUser) return;
    let cancelled = false;
    setProfileLoading(true);
    setProjects([]);

    fetchPIProfileDoc(piUser.uid)
      .then((profile) => {
        if (!cancelled) {
          setPiProfile(profile);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load PI profile:', err);
          setPiProfile(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setProfileLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [piUser]);

  // 3. Subscribe strictly to THIS PI's isolated Firestore subcollection
  useEffect(() => {
    if (!piUser || !piProfile?.consented) {
      setProjects([]);
      setProjectsLoading(false);
      return;
    }

    setProjectsLoading(true);
    const unsubscribe = subscribeToPIProjects(
      piUser.uid,
      (nextProjects) => {
        setProjects(nextProjects);
        setProjectsLoading(false);
      },
      (err) => {
        console.error('Project subscription error:', err);
        setProjectsLoading(false);
        pushToast(
          'error',
          'Could not sync IRB projects',
          'Please verify your connection and try refreshing.'
        );
      }
    );

    return () => unsubscribe();
  }, [piUser, piProfile?.consented, pushToast]);

  // 4. Secondary Google Workspace Auth Listener (Gmail + Drive)
  useEffect(() => {
    const unsubscribe = initWorkspaceAuth(
      (user) => {
        setWorkspaceUser(user);
        setIsGoogleConnected(true);
      },
      () => {
        setWorkspaceUser(null);
        setIsGoogleConnected(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleWorkspaceSignIn = async () => {
    setIsSigningInWorkspace(true);
    try {
      const result = await workspaceGoogleSignIn();
      setWorkspaceUser(result.user);
      setIsGoogleConnected(true);
      pushToast(
        'success',
        'Google Workspace connected',
        `Gmail & Drive active for ${result.user.email || result.user.displayName || 'Google user'}.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.';
      pushToast('error', 'Google connection unsuccessful', msg);
    } finally {
      setIsSigningInWorkspace(false);
    }
  };

  const handleWorkspaceSignOut = async () => {
    await workspaceLogout();
    setWorkspaceUser(null);
    setIsGoogleConnected(false);
    pushToast('info', 'Disconnected Google Workspace');
  };

  const handlePISignOut = async (targetTab: 'login' | 'register' = 'login') => {
    setPortalInitialTab(targetTab);
    try {
      // Also sign out Workspace session so another PI on the same device never inherits Gmail/Drive tokens
      if (isGoogleConnected) {
        await workspaceLogout().catch(() => undefined);
        setWorkspaceUser(null);
        setIsGoogleConnected(false);
      }
      await logoutPIAccount();
      setActiveFilter('all');
      setPiRoleFilter('all');
      setResponsibleFilter('all');
      setSearchQuery('');
      pushToast(
        'info',
        targetTab === 'register' ? 'Ready to register another PI' : 'Signed out',
        'Your private IRB workspace has been locked.'
      );
    } catch {
      pushToast('error', 'Sign-out failed', 'Please try again.');
    }
  };

  const handleNewPIRegistered = async (
    user: User,
    profile: PIConsentProfile,
    seedSampleProjects: boolean
  ) => {
    setPiUser(user);
    setPiProfile(profile);
    if (seedSampleProjects) {
      const seeded = createSeedProjects();
      await batchCreatePIProjects(user.uid, seeded);
    }
    pushToast(
      'success',
      'Private PI workspace created',
      `Welcome, ${profile.piName} (@${profile.username}).`
    );
  };

  const handleUpdatePIProfile = async (updatedProfile: PIConsentProfile) => {
    if (!piUser) return;
    try {
      const merged: PIConsentProfile = {
        ...updatedProfile,
        ownerId: piUser.uid,
        username: piProfile?.username ?? updatedProfile.username,
      };
      await updatePIProfileDoc(piUser.uid, merged);
      setPiProfile(merged);
      setConsentModalOpen(false);
      pushToast('success', 'PI registration updated', `Saved for ${merged.piName}.`);
    } catch {
      pushToast('error', 'Could not update PI profile', 'Please try again.');
    }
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

  // Unique Responsible People for filtering & form lookup
  const knownResponsibles = useMemo(() => {
    const byName = new Map<string, { name: string; email: string }>();
    for (const p of projects) {
      const name = p.responsibleName.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const existing = byName.get(key);
      if (!existing || (!existing.email && p.responsibleEmail)) {
        byName.set(key, { name, email: p.responsibleEmail.trim() });
      }
    }
    return Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [projects]);

  // Filtered and Expiration-Date Sorted Projects (closest first by default)
  const displayedProjects = useMemo(() => {
    const queryText = searchQuery.trim().toLowerCase();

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

      if (
        responsibleFilter !== 'all' &&
        p.responsibleName.trim().toLowerCase() !== responsibleFilter.toLowerCase()
      ) {
        return false;
      }

      if (queryText) {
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
        if (!haystack.includes(queryText)) return false;
      }

      return true;
    });

    return sortProjectsByExpiration(filtered, sortDirection);
  }, [projects, activeFilter, piRoleFilter, responsibleFilter, searchQuery, sortDirection]);

  const activeReminderProject = useMemo(() => {
    if (!reminderTarget) return null;
    return projects.find((p) => p.id === reminderTarget.projectId) ?? null;
  }, [projects, reminderTarget]);

  const suggestedCode = useMemo(
    () => generateNextProtocolCode(projects),
    [projects]
  );

  // Per-PI Firestore CRUD Handlers
  const handleSaveProject = async (saved: IRBProject) => {
    if (!piUser) return;
    try {
      const exists = projects.some((p) => p.id === saved.id);
      if (exists) {
        await updatePIProjectDoc(piUser.uid, saved);
      } else {
        await createPIProjectDoc(piUser.uid, saved);
      }
      setFormOpen(false);
      setEditingProject(null);
      pushToast(
        'success',
        exists ? 'Project updated' : 'IRB project added',
        `${saved.title} (${saved.protocolCode})`
      );
    } catch {
      pushToast(
        'error',
        'Could not save project',
        'Please check your inputs and try again.'
      );
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!piUser) return;
    const target = projects.find((p) => p.id === projectId);
    try {
      await deletePIProjectDoc(piUser.uid, projectId);
      setFormOpen(false);
      setEditingProject(null);
      pushToast(
        'info',
        'Project removed',
        target ? `${target.title} (${target.protocolCode})` : undefined
      );
    } catch {
      pushToast('error', 'Could not delete project');
    }
  };

  const handleMarkReminderSent = async (
    projectId: string,
    milestone: ReminderMilestone,
    sentTo: string
  ) => {
    if (!piUser) return;
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const updatedReminders = {
      ...target.reminders,
      [milestone]: {
        sent: true,
        sentAt: nowIso,
        sentTo: sentTo || target.responsibleEmail || null,
      },
    };
    try {
      await updatePIProjectRemindersDoc(piUser.uid, projectId, updatedReminders);
    } catch {
      pushToast('error', 'Could not update reminder status');
    }
  };

  const handleResetReminderSent = async (
    projectId: string,
    milestone: ReminderMilestone
  ) => {
    if (!piUser) return;
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;
    const updatedReminders = {
      ...target.reminders,
      [milestone]: { sent: false, sentAt: null, sentTo: null },
    };
    try {
      await updatePIProjectRemindersDoc(piUser.uid, projectId, updatedReminders);
    } catch {
      pushToast('error', 'Could not reset reminder status');
    }
  };

  const handleReplaceProjects = async (incoming: IRBProject[]) => {
    if (!piUser) return;
    try {
      await batchReplaceAllPIProjects(piUser.uid, projects, incoming);
    } catch {
      pushToast('error', 'Could not replace projects in your workspace');
    }
  };

  const handleMergeCsvProjects = async (incoming: IRBProject[]) => {
    if (!piUser) return;
    try {
      await batchMergePIProjects(piUser.uid, projects, incoming);
      pushToast(
        'success',
        'CSV records merged',
        `Merged ${incoming.length} project(s) into your private IRB portfolio.`
      );
    } catch {
      pushToast('error', 'Could not merge CSV projects');
    }
  };

  const handleResetFilters = () => {
    setActiveFilter('all');
    setPiRoleFilter('all');
    setResponsibleFilter('all');
    setSearchQuery('');
  };

  // Initial Auth / Profile Loading Screen
  if (!authReady || (piUser && profileLoading)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        <p className="mt-3 text-sm font-medium">Loading private PI workspace...</p>
      </div>
    );
  }

  // Unauthenticated OR Authenticated Without Completed PI Registration/Consent
  if (!piUser || !piProfile) {
    return (
      <PIAuthPortal
        initialTab={portalInitialTab}
        pendingProfileUser={piUser}
        onAuthenticated={handleNewPIRegistered}
        onLoginSuccess={() => undefined}
      />
    );
  }

  const isExpiryWindowFilter =
    activeFilter === 'expiring60' || activeFilter === 'expiring30';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <div className="mx-auto max-w-[1400px] px-4 py-7 sm:px-6 lg:px-8">
        {/* Top Header */}
        <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px]">
              IRB Project Overview
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              PI: <span className="font-semibold text-slate-800">{piProfile.piName}</span>{' '}
              <span className="text-slate-400 tabular-nums-mono">
                (@{piProfile.username})
              </span>
              {piProfile.institution ? ` · ${piProfile.institution}` : ''}
              {' · '}Private workspace enabled{' '}
              {formatShortTimestamp(piProfile.consentedAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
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
                setEditingProject(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New IRB Project</span>
            </button>

            <button
              type="button"
              onClick={() => void handlePISignOut('login')}
              title="Sign out to switch PI accounts"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign Out</span>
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

            {/* Responsible Person Filter */}
            {knownResponsibles.length > 0 && (
              <select
                value={responsibleFilter}
                onChange={(e) => setResponsibleFilter(e.target.value)}
                aria-label="Filter by responsible person"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              >
                <option value="all">All Responsible</option>
                {knownResponsibles.map((person) => (
                  <option key={person.name} value={person.name}>
                    {person.name}
                  </option>
                ))}
              </select>
            )}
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
              placeholder="Search project, ID, or responsible..."
              aria-label="Search IRB projects"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </div>

        {/* Main Expiration-Sorted Table */}
        <main className="mt-5">
          {projectsLoading ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center text-slate-500">
              <Loader2 className="mx-auto h-5 w-5 animate-spin text-indigo-600" />
              <p className="mt-2.5 text-sm">Loading your private IRB portfolio...</p>
            </div>
          ) : (
            <ProjectTable
              projects={displayedProjects}
              totalCount={projects.length}
              sortDirection={sortDirection}
              onToggleSortDirection={() =>
                setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
              }
              onEditProject={(project) => {
                setEditingProject(project);
                setFormOpen(true);
              }}
              onOpenReminder={(project, milestone) =>
                setReminderTarget({ projectId: project.id, milestone })
              }
              onResetFilters={handleResetFilters}
              onCreateProject={() => {
                setEditingProject(null);
                setFormOpen(true);
              }}
            />
          )}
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
            projects
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => void handlePISignOut('register')}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition-colors hover:text-indigo-600"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Register Another PI
            </button>
            <button
              type="button"
              onClick={() => setConsentModalOpen(true)}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition-colors hover:text-indigo-600"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              PI Profile &amp; Consent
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

      {/* PI Profile & Consent Modal */}
      {consentModalOpen && (
        <PIConsentView
          mode="modal"
          existingProfile={piProfile}
          hasExistingProjects={projects.length > 0}
          onConfirmConsent={(updated) => void handleUpdatePIProfile(updated)}
          onClose={() => setConsentModalOpen(false)}
        />
      )}

      {/* Add / Edit Project Modal */}
      <ProjectFormModal
        isOpen={formOpen}
        editingProject={editingProject}
        suggestedCode={suggestedCode}
        knownResponsibles={knownResponsibles}
        onClose={() => {
          setFormOpen(false);
          setEditingProject(null);
        }}
        onSave={(saved) => void handleSaveProject(saved)}
        onDelete={(id) => void handleDeleteProject(id)}
      />

      {/* Gmail Reminder Confirmation Modal */}
      <ReminderEmailModal
        isOpen={Boolean(reminderTarget && activeReminderProject)}
        project={activeReminderProject}
        milestone={reminderTarget?.milestone ?? null}
        defaultCcEmail={piProfile.piEmail || null}
        isGoogleConnected={isGoogleConnected}
        googleEmail={workspaceUser?.email ?? null}
        isSigningIn={isSigningInWorkspace}
        onGoogleSignIn={handleWorkspaceSignIn}
        onClose={() => setReminderTarget(null)}
        onMarkSent={(pid, m, sentTo) => void handleMarkReminderSent(pid, m, sentTo)}
        onResetSent={(pid, m) => void handleResetReminderSent(pid, m)}
        onNotify={pushToast}
      />

      {/* Google Drive Sync & CSV Backup Modal */}
      <SyncBackupModal
        isOpen={syncModalOpen}
        projects={projects}
        piProfile={piProfile}
        isGoogleConnected={isGoogleConnected}
        googleUserName={workspaceUser?.displayName ?? null}
        googleEmail={workspaceUser?.email ?? null}
        isSigningIn={isSigningInWorkspace}
        onGoogleSignIn={handleWorkspaceSignIn}
        onGoogleSignOut={handleWorkspaceSignOut}
        onReplaceProjects={(nextProjects) => void handleReplaceProjects(nextProjects)}
        onMergeProjects={(incoming) => void handleMergeCsvProjects(incoming)}
        onRestoreSampleData={() => {
          void handleReplaceProjects(createSeedProjects()).then(() => {
            pushToast('info', 'Loaded 6 example IRB protocols into your workspace');
          });
        }}
        onClearAllProjects={() => {
          void handleReplaceProjects([]).then(() => {
            pushToast('info', 'Cleared all projects from your workspace');
          });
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
