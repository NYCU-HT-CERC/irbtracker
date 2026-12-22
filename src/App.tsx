import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Loader2,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  CustomCategoryRecord,
  CustomStatusRecord,
  IRBProject,
  PIConsentProfile,
  PIRoleFilter,
  PortfolioBackupRecord,
  ReminderMilestone,
  SummaryFilter,
  ToastMessage,
} from './types/irb';
import {
  createSeedProjects,
  DEFAULT_IRB_STATUSES,
  DEFAULT_PROJECT_CATEGORIES,
  formatIRBStatus,
  formatProjectCategory,
  formatShortTimestamp,
  generateNextProtocolCode,
  getDaysRemaining,
  isExpiringWithinDays,
  normalizeIRBStatus,
  sortProjectsByExpiration,
} from './utils/irbHelpers';
import {
  triggerCsvDownload,
  triggerEmptyCsvTemplateDownload,
} from './utils/csvBackup';
import {
  batchCreatePIProjects,
  batchMergePIProjects,
  checkIsAdminUser,
  computeProjectsContentHash,
  createPICustomCategoryDoc,
  createPICustomStatusDoc,
  createPIProjectDoc,
  deletePICustomCategoryDoc,
  deletePICustomStatusDoc,
  deletePIProjectDoc,
  extractReadableFirestoreError,
  fetchPIBackups,
  fetchPICustomCategories,
  fetchPICustomStatuses,
  fetchPIProfileDoc,
  logoutPIAccount,
  savePIDailyBackupSnapshot,
  subscribePIAuth,
  subscribeToPIProjects,
  updatePIProfileDoc,
  updatePIProjectDoc,
  updatePIProjectRemindersDoc,
} from './services/firebaseClient';
import { SummaryCards, SummaryCounts } from './components/SummaryCards';
import { ProjectTable } from './components/ProjectTable';
import { ProjectFormModal } from './components/ProjectFormModal';
import { ReminderEmailModal } from './components/ReminderEmailModal';
import { SyncBackupModal } from './components/SyncBackupModal';
import { PIConsentView } from './components/PIConsentView';
import { PIAuthPortal } from './components/PIAuthPortal';
import { AdminUserModal } from './components/AdminUserModal';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { useLanguage } from './i18n/LanguageContext';

const ROLE_TAB_KEYS: PIRoleFilter[] = ['all', 'PI', 'Co-PI'];

export default function App() {
  const { language, t } = useLanguage();

  // Primary PI Auth & Isolated Profile State
  const [authReady, setAuthReady] = useState(false);
  const [piUser, setPiUser] = useState<User | null>(null);
  const [piProfile, setPiProfile] = useState<PIConsentProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // Isolated Per-PI Projects, Custom Categories, Custom Statuses & Daily Snapshots from Firestore
  const [projects, setProjects] = useState<IRBProject[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [customCategories, setCustomCategories] = useState<CustomCategoryRecord[]>([]);
  const [customStatuses, setCustomStatuses] = useState<CustomStatusRecord[]>([]);
  const [backups, setBackups] = useState<PortfolioBackupRecord[]>([]);
  const [backupsLoading, setBackupsLoading] = useState(false);
  const [backupsReady, setBackupsReady] = useState(false);
  const backupsRef = useRef<PortfolioBackupRecord[]>([]);
  const lastBackupHashRef = useRef<string>('');
  const backupInFlightRef = useRef(false);

  useEffect(() => {
    backupsRef.current = backups;
  }, [backups]);

  // Filters & Sorting
  const [activeFilter, setActiveFilter] = useState<SummaryFilter>('all');
  const [piRoleFilter, setPiRoleFilter] = useState<PIRoleFilter>('all');
  const [responsibleFilter, setResponsibleFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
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
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (tone: ToastMessage['tone'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, tone, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, tone === 'error' ? 10000 : 4200);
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
        setCustomCategories([]);
        setCustomStatuses([]);
        setBackups([]);
        setBackupsLoading(false);
        setBackupsReady(false);
        backupsRef.current = [];
        lastBackupHashRef.current = '';
        backupInFlightRef.current = false;
        setProjectsLoading(false);
        setProfileLoading(false);
        setFormOpen(false);
        setEditingProject(null);
        setReminderTarget(null);
        setSyncModalOpen(false);
        setConsentModalOpen(false);
        setAdminModalOpen(false);
        setIsAdmin(false);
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

  // 2b. Check verified Admin privileges (for optional PI account provisioning panel)
  useEffect(() => {
    if (!piUser) {
      setIsAdmin(false);
      return;
    }
    let cancelled = false;
    checkIsAdminUser(piUser)
      .then((flag) => {
        if (!cancelled) setIsAdmin(flag);
      })
      .catch(() => {
        if (!cancelled) setIsAdmin(false);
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
          t.toasts.syncProjectsError,
          t.toasts.syncProjectsErrorDesc
        );
      }
    );

    return () => unsubscribe();
  }, [piUser, piProfile?.consented, pushToast, t.toasts.syncProjectsError, t.toasts.syncProjectsErrorDesc]);

  // 3b. Load PI's custom project categories & custom IRB statuses once on workspace open
  useEffect(() => {
    if (!piUser || !piProfile?.consented) {
      setCustomCategories([]);
      setCustomStatuses([]);
      return;
    }
    let cancelled = false;
    fetchPICustomCategories(piUser.uid)
      .then((list) => {
        if (!cancelled) setCustomCategories(list);
      })
      .catch((err) => {
        console.error('Failed to load custom categories:', err);
      });
    fetchPICustomStatuses(piUser.uid)
      .then((list) => {
        if (!cancelled) setCustomStatuses(list);
      })
      .catch((err) => {
        console.error('Failed to load custom statuses:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [piUser, piProfile?.consented]);

  // 3c. Load PI's existing rolling daily backup snapshots once on workspace open
  useEffect(() => {
    if (!piUser || !piProfile?.consented) {
      setBackups([]);
      setBackupsLoading(false);
      setBackupsReady(false);
      lastBackupHashRef.current = '';
      return;
    }
    let cancelled = false;
    setBackupsLoading(true);
    setBackupsReady(false);

    fetchPIBackups(piUser.uid)
      .then((list) => {
        if (!cancelled) {
          setBackups(list);
          backupsRef.current = list;
          lastBackupHashRef.current = list[0]?.contentHash ?? '';
          setBackupsReady(true);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load daily backup snapshots:', err);
          setBackupsReady(true);
        }
      })
      .finally(() => {
        if (!cancelled) setBackupsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [piUser, piProfile?.consented]);

  // 3d. Debounced automatic daily snapshot (strictly outside onSnapshot; skips no-op writes)
  useEffect(() => {
    if (
      !piUser ||
      !piProfile?.consented ||
      projectsLoading ||
      !backupsReady ||
      projects.length === 0
    ) {
      return;
    }

    const nextHash = computeProjectsContentHash(projects);
    if (!nextHash || nextHash === lastBackupHashRef.current) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled || backupInFlightRef.current) return;
      backupInFlightRef.current = true;
      void savePIDailyBackupSnapshot(piUser.uid, projects, backupsRef.current)
        .then((res) => {
          if (!cancelled) {
            setBackups(res.backups);
            backupsRef.current = res.backups;
            lastBackupHashRef.current = nextHash;
          }
        })
        .catch((err) => {
          console.error('Automatic daily snapshot failed:', err);
        })
        .finally(() => {
          backupInFlightRef.current = false;
        });
    }, 2500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [piUser, piProfile?.consented, projects, projectsLoading, backupsReady]);

  const handlePISignOut = async (forNewRegistration = false) => {
    try {
      await logoutPIAccount();
      setActiveFilter('all');
      setPiRoleFilter('all');
      setResponsibleFilter('all');
      setCategoryFilter('all');
      setSearchQuery('');
      pushToast(
        'info',
        forNewRegistration ? t.toasts.readyRegisterAnother : t.toasts.signedOut,
        t.toasts.signedOutDesc
      );
    } catch {
      pushToast('error', t.toasts.signOutFailed, t.toasts.tryAgain);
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
      t.toasts.workspaceCreated,
      t.toasts.welcome(profile.piName)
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
      pushToast('success', t.toasts.piUpdated, t.toasts.savedFor(merged.piName));
    } catch {
      pushToast('error', t.toasts.piUpdateFailed, t.toasts.tryAgain);
    }
  };

  // Summary KPI Counts (includes Expiring < 60 Days, Expiring < 30 Days, and Overdue)
  const summaryCounts: SummaryCounts = useMemo(() => {
    let approved = 0;
    let expiring60 = 0;
    let expiring30 = 0;
    let overdue = 0;
    let underReview = 0;
    let preparation = 0;

    for (const p of projects) {
      const daysRemaining = getDaysRemaining(p.expirationDate);
      if (daysRemaining !== null && daysRemaining < 0) {
        overdue++;
      }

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

    return { approved, expiring60, expiring30, overdue, underReview, preparation };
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

  // Unique Supervising Professors for form autocomplete
  const knownProfessors = useMemo(() => {
    const byName = new Map<string, { name: string; email: string }>();
    for (const p of projects) {
      const name = (p.professorName ?? '').trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const existing = byName.get(key);
      if (!existing || (!existing.email && p.professorEmail)) {
        byName.set(key, { name, email: (p.professorEmail ?? '').trim() });
      }
    }
    return Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [projects]);

  // Combined ordered list of built-in defaults + saved custom categories + any imported project categories
  const availableCategories = useMemo(() => {
    const seen = new Set<string>();
    const ordered: string[] = [];
    const addUnique = (name: string) => {
      const cleaned = name.trim();
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        ordered.push(cleaned);
      }
    };
    for (const def of DEFAULT_PROJECT_CATEGORIES) addUnique(def);
    for (const rec of customCategories) addUnique(rec.name);
    for (const p of projects) {
      if (p.projectCategory) addUnique(p.projectCategory);
    }
    return ordered;
  }, [customCategories, projects]);

  // Combined ordered list of built-in defaults + saved custom IRB statuses + any imported project statuses
  const availableStatuses = useMemo(() => {
    const seen = new Set<string>();
    const ordered: string[] = [];
    const addUnique = (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const cleaned = normalizeIRBStatus(trimmed);
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        ordered.push(cleaned);
      }
    };
    for (const def of DEFAULT_IRB_STATUSES) addUnique(def);
    for (const rec of customStatuses) addUnique(rec.name);
    for (const p of projects) {
      if (p.status) addUnique(p.status);
    }
    return ordered;
  }, [customStatuses, projects]);

  const statusTabKeys: SummaryFilter[] = useMemo(() => {
    // Keep familiar progression order for built-in tabs, followed by any custom statuses
    const preferredBuiltInOrder = [
      'Preparation',
      'Under Review',
      'Amending',
      'Approved / Active',
      'Withdrawal',
      'Terminate',
    ];
    const extras = availableStatuses.filter(
      (st) => !preferredBuiltInOrder.includes(st)
    );
    return ['all', ...preferredBuiltInOrder, ...extras];
  }, [availableStatuses]);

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
        activeFilter !== 'all' &&
        activeFilter !== 'expiring60' &&
        activeFilter !== 'expiring30' &&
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

      if (
        categoryFilter !== 'all' &&
        (p.projectCategory ?? '').trim().toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }

      if (queryText) {
        const haystack = [
          p.title,
          p.protocolCode,
          p.projectCategory,
          formatProjectCategory(p.projectCategory, language),
          p.responsibleName,
          p.responsibleEmail,
          p.professorName,
          p.professorEmail,
          p.piRole,
          p.status,
          formatIRBStatus(p.status, language),
          p.notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(queryText)) return false;
      }

      return true;
    });

    return sortProjectsByExpiration(filtered, sortDirection);
  }, [
    projects,
    activeFilter,
    piRoleFilter,
    responsibleFilter,
    categoryFilter,
    searchQuery,
    sortDirection,
    language,
  ]);

  const activeReminderProject = useMemo(() => {
    if (!reminderTarget) return null;
    return projects.find((p) => p.id === reminderTarget.projectId) ?? null;
  }, [projects, reminderTarget]);

  const suggestedCode = useMemo(
    () => generateNextProtocolCode(projects),
    [projects]
  );

  // Per-PI Firestore CRUD Handlers
  const handleSaveProject = async (
    saved: IRBProject
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!piUser) return { ok: false, error: 'Not signed in.' };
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
        exists ? t.toasts.projectUpdated : t.toasts.projectAdded,
        `${saved.title} (${saved.protocolCode})`
      );
      return { ok: true };
    } catch (err) {
      const detail = extractReadableFirestoreError(err);
      pushToast('error', t.toasts.projectSaveFailed, detail);
      return { ok: false, error: detail };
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
        t.toasts.projectRemoved,
        target ? `${target.title} (${target.protocolCode})` : undefined
      );
    } catch (err) {
      pushToast('error', t.toasts.projectDeleteFailed, extractReadableFirestoreError(err));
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
    } catch (err) {
      pushToast('error', t.toasts.reminderUpdateFailed, extractReadableFirestoreError(err));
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
    } catch (err) {
      pushToast('error', t.toasts.reminderResetFailed, extractReadableFirestoreError(err));
    }
  };

  const handleLoadSampleProjects = async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    if (!piUser) return { ok: false, error: 'Not signed in.' };
    if (projects.length > 0) {
      return { ok: false, error: t.syncModal.samplesOnlyWhenEmpty };
    }
    try {
      await batchCreatePIProjects(piUser.uid, createSeedProjects());
      pushToast('info', t.toasts.loadedSamples);
      return { ok: true };
    } catch (err) {
      const detail = extractReadableFirestoreError(err);
      pushToast('error', t.toasts.loadSamplesFailed, detail);
      return { ok: false, error: detail };
    }
  };

  const handleMergeCsvProjects = async (
    incoming: IRBProject[]
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!piUser) return { ok: false, error: 'Not signed in.' };
    try {
      await batchMergePIProjects(piUser.uid, projects, incoming);
      pushToast(
        'success',
        t.toasts.csvMerged,
        t.toasts.csvMergedDesc(incoming.length)
      );
      return { ok: true };
    } catch (err) {
      const detail = extractReadableFirestoreError(err);
      pushToast('error', t.toasts.csvMergeFailed, detail);
      return { ok: false, error: detail };
    }
  };

  const handleManualBackupNow = async (): Promise<{
    ok: boolean;
    status?: 'created' | 'updated' | 'skipped' | 'empty';
    error?: string;
  }> => {
    if (!piUser) return { ok: false, error: 'Not signed in.' };
    if (projects.length === 0) {
      pushToast('info', t.syncModal.toastBackupEmpty);
      return { ok: true, status: 'empty' };
    }
    try {
      const res = await savePIDailyBackupSnapshot(
        piUser.uid,
        projects,
        backupsRef.current
      );
      setBackups(res.backups);
      backupsRef.current = res.backups;
      const hash = computeProjectsContentHash(projects);
      if (hash) lastBackupHashRef.current = hash;

      if (res.status === 'skipped') {
        pushToast(
          'info',
          t.syncModal.toastBackupUpToDate,
          t.syncModal.toastBackupUpToDateDesc
        );
      } else if (res.status === 'created' || res.status === 'updated') {
        pushToast(
          'success',
          t.syncModal.toastBackupSaved,
          t.syncModal.toastBackupSavedDesc(
            res.snapshotDate ?? '',
            projects.length
          )
        );
      }
      return { ok: true, status: res.status };
    } catch (err) {
      const detail = extractReadableFirestoreError(err);
      pushToast('error', t.syncModal.toastBackupFailed, detail);
      return { ok: false, error: detail };
    }
  };

  const handleRefreshBackups = async (): Promise<void> => {
    if (!piUser) return;
    setBackupsLoading(true);
    try {
      const list = await fetchPIBackups(piUser.uid);
      setBackups(list);
      backupsRef.current = list;
      lastBackupHashRef.current = list[0]?.contentHash ?? '';
    } catch (err) {
      pushToast(
        'error',
        t.syncModal.toastBackupFailed,
        extractReadableFirestoreError(err)
      );
    } finally {
      setBackupsLoading(false);
    }
  };

  const handleAddCustomCategory = async (name: string): Promise<string | null> => {
    if (!piUser) return null;
    const created = await createPICustomCategoryDoc(piUser.uid, name);
    setCustomCategories((prev) => [...prev, created]);
    return created.name;
  };

  const handleDeleteCustomCategory = async (categoryId: string): Promise<void> => {
    if (!piUser) return;
    await deletePICustomCategoryDoc(piUser.uid, categoryId);
    setCustomCategories((prev) => prev.filter((item) => item.id !== categoryId));
  };

  const handleAddCustomStatus = async (name: string): Promise<string | null> => {
    if (!piUser) return null;
    const created = await createPICustomStatusDoc(piUser.uid, name);
    setCustomStatuses((prev) => [...prev, created]);
    return created.name;
  };

  const handleDeleteCustomStatus = async (statusId: string): Promise<void> => {
    if (!piUser) return;
    await deletePICustomStatusDoc(piUser.uid, statusId);
    setCustomStatuses((prev) => prev.filter((item) => item.id !== statusId));
  };

  const handleResetFilters = () => {
    setActiveFilter('all');
    setPiRoleFilter('all');
    setResponsibleFilter('all');
    setCategoryFilter('all');
    setSearchQuery('');
  };

  // Initial Auth / Profile Loading Screen
  if (!authReady || (piUser && profileLoading)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        <p className="mt-3 text-sm font-medium">{t.loadingWorkspace}</p>
      </div>
    );
  }

  // Unauthenticated OR Authenticated Without Completed PI Registration/Consent
  if (!piUser || !piProfile) {
    return (
      <PIAuthPortal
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
              {t.appTitle}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {t.header.piPrefix}{' '}
              <span className="font-semibold text-slate-800">{piProfile.piName}</span>
              {piProfile.institution ? ` · ${piProfile.institution}` : ''}
              {' · '}
              {t.header.registeredPrefix}{' '}
              {formatShortTimestamp(new Date().toISOString(), language)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <LanguageSwitcher />

            {isAdmin && (
              <button
                type="button"
                onClick={() => setAdminModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-sm font-medium text-indigo-700 transition-colors hover:bg-indigo-100/70 whitespace-nowrap"
              >
                <Users className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                <span>{t.header.adminUsers}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSyncModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>{t.header.backupAndCsv}</span>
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
              <span>{t.header.newProject}</span>
            </button>

            <button
              type="button"
              onClick={() => void handlePISignOut(false)}
              title={t.header.signOutTitle}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{t.header.signOut}</span>
            </button>
          </div>
        </header>

        {/* 5-Card Status Summary Strip */}
        <div className="mt-6">
          <SummaryCards counts={summaryCounts} />
        </div>

        {/* Filter & Search Toolbar */}
        <div className="mt-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {/* Status (狀態) Filter Dropdown */}
            <select
              value={isExpiryWindowFilter ? 'all' : activeFilter}
              onChange={(e) => setActiveFilter(e.target.value)}
              aria-label={t.toolbar.filterByStatusAria}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              <option value="all">{t.toolbar.allStatuses}</option>
              {statusTabKeys
                .filter((key) => key !== 'all')
                .map((key) => (
                  <option key={key} value={key}>
                    {formatIRBStatus(key, language)}
                  </option>
                ))}
            </select>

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
                    ? t.summary.expiring30
                    : t.summary.expiring60}
                </span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {/* PI / Co-PI Role (角色) Filter Dropdown */}
            <select
              value={piRoleFilter}
              onChange={(e) => setPiRoleFilter(e.target.value as PIRoleFilter)}
              aria-label={t.toolbar.filterByRoleAria}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              {ROLE_TAB_KEYS.map((roleKey) => (
                <option key={roleKey} value={roleKey}>
                  {roleKey === 'all'
                    ? t.toolbar.allRoles
                    : t.roleShortLabels[roleKey]}
                </option>
              ))}
            </select>

            {/* Responsible Person Filter */}
            {knownResponsibles.length > 0 && (
              <select
                value={responsibleFilter}
                onChange={(e) => setResponsibleFilter(e.target.value)}
                aria-label={t.toolbar.filterByResponsibleAria}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              >
                <option value="all">{t.toolbar.allResponsible}</option>
                {knownResponsibles.map((person) => (
                  <option key={person.name} value={person.name}>
                    {person.name}
                  </option>
                ))}
              </select>
            )}

            {/* Category (計畫類別) Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label={t.toolbar.filterByCategoryAria}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              <option value="all">{t.toolbar.allCategories}</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {formatProjectCategory(cat, language)}
                </option>
              ))}
            </select>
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
              placeholder={t.toolbar.searchPlaceholder}
              aria-label={t.toolbar.searchAria}
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </div>

        {/* Main Expiration-Sorted Table */}
        <main className="mt-5">
          {projectsLoading ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center text-slate-500">
              <Loader2 className="mx-auto h-5 w-5 animate-spin text-indigo-600" />
              <p className="mt-2.5 text-sm">{t.loadingPortfolio}</p>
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
          <p className="tabular-nums-mono">
            {t.footer.showing(displayedProjects.length, projects.length)}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => void handlePISignOut(true)}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition-colors hover:text-indigo-600"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              {t.footer.registerAnotherPI}
            </button>
            <button
              type="button"
              onClick={() => setConsentModalOpen(true)}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition-colors hover:text-indigo-600"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {t.footer.piProfileConsent}
            </button>
            <button
              type="button"
              onClick={() => {
                const file = triggerEmptyCsvTemplateDownload();
                pushToast(
                  'success',
                  t.toasts.emptyCsvDownloaded,
                  t.toasts.emptyCsvDownloadedDesc(file)
                );
              }}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition-colors hover:text-indigo-600"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {t.footer.emptyCsvTemplate}
            </button>
            <button
              type="button"
              onClick={() => {
                const file = triggerCsvDownload(projects);
                pushToast('success', t.toasts.csvBackupDownloaded, file);
              }}
              disabled={projects.length === 0}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition-colors hover:text-indigo-600 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {t.footer.exportCsv}
            </button>
            <button
              type="button"
              onClick={() => setSyncModalOpen(true)}
              className="font-medium text-slate-600 transition-colors hover:text-indigo-600"
            >
              {t.footer.driveAndImportBackup}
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
        knownProfessors={knownProfessors}
        availableCategories={availableCategories}
        customCategoryRecords={customCategories}
        onAddCategory={handleAddCustomCategory}
        onDeleteCategory={handleDeleteCustomCategory}
        availableStatuses={availableStatuses}
        customStatusRecords={customStatuses}
        onAddStatus={handleAddCustomStatus}
        onDeleteStatus={handleDeleteCustomStatus}
        onClose={() => {
          setFormOpen(false);
          setEditingProject(null);
        }}
        onSave={handleSaveProject}
        onDelete={(id) => void handleDeleteProject(id)}
      />

      {/* IRB Reminder Email Modal (No Extra Sign-In Required) */}
      <ReminderEmailModal
        isOpen={Boolean(reminderTarget && activeReminderProject)}
        project={activeReminderProject}
        milestone={reminderTarget?.milestone ?? null}
        defaultCcEmail={piProfile.piEmail || null}
        onClose={() => setReminderTarget(null)}
        onMarkSent={(pid, m, sentTo) => void handleMarkReminderSent(pid, m, sentTo)}
        onResetSent={(pid, m) => void handleResetReminderSent(pid, m)}
        onNotify={pushToast}
      />

      {/* Admin PI Account Provisioning Modal */}
      <AdminUserModal
        isOpen={adminModalOpen && isAdmin}
        adminUid={piUser.uid}
        onClose={() => setAdminModalOpen(false)}
        onNotify={pushToast}
      />

      {/* Backups & Workspace Data Modal */}
      <SyncBackupModal
        isOpen={syncModalOpen}
        projects={projects}
        backups={backups}
        backupsLoading={backupsLoading}
        onBackupNow={handleManualBackupNow}
        onRefreshBackups={handleRefreshBackups}
        onMergeProjects={handleMergeCsvProjects}
        onLoadSampleData={handleLoadSampleProjects}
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
