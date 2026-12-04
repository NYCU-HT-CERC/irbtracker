import {
  IRBProject,
  MilestoneVisualState,
  ReminderMilestone,
  ReminderRecord,
} from '../types/irb';

export const STORAGE_KEY = 'irb_portfolio_projects_v1';

export const MILESTONE_ORDER: ReminderMilestone[] = ['6m', '3m', '1m'];

export const MILESTONE_META: Record<
  ReminderMilestone,
  { label: string; shortLabel: string; months: number }
> = {
  '6m': { label: '6 Month', shortLabel: '6M', months: 6 },
  '3m': { label: '3 Month', shortLabel: '3M', months: 3 },
  '1m': { label: '1 Month', shortLabel: '1M', months: 1 },
};

export function createEmptyReminder(): ReminderRecord {
  return { sent: false, sentAt: null, sentTo: null };
}

export function createDefaultReminders(): Record<ReminderMilestone, ReminderRecord> {
  return {
    '6m': createEmptyReminder(),
    '3m': createEmptyReminder(),
    '1m': createEmptyReminder(),
  };
}

/**
 * Parse a YYYY-MM-DD string into a local midnight Date to prevent UTC timezone shifts.
 */
export function parseLocalIsoDate(isoDate: string | null | undefined): Date | null {
  if (!isoDate) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

export function formatLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayLocal(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function addDaysToTodayIso(days: number): string {
  const d = getTodayLocal();
  d.setDate(d.getDate() + days);
  return formatLocalIsoDate(d);
}

export function getDaysRemaining(expirationDate: string | null): number | null {
  const exp = parseLocalIsoDate(expirationDate);
  if (!exp) return null;
  const today = getTodayLocal();
  const diffMs = exp.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function subtractMonths(date: Date, months: number): Date {
  const result = new Date(date.getFullYear(), date.getMonth() - months, date.getDate());
  // Clamp end-of-month rollovers (e.g., Aug 31 - 6m -> Feb 28/29)
  const expectedMonth = (((date.getMonth() - months) % 12) + 12) % 12;
  if (result.getMonth() !== expectedMonth) {
    result.setDate(0);
  }
  return result;
}

export function getMilestoneTargetDate(
  expirationDate: string | null,
  milestone: ReminderMilestone
): Date | null {
  const exp = parseLocalIsoDate(expirationDate);
  if (!exp) return null;
  return subtractMonths(exp, MILESTONE_META[milestone].months);
}

export function getMilestoneState(
  project: IRBProject,
  milestone: ReminderMilestone
): MilestoneVisualState {
  if (project.reminders[milestone]?.sent) {
    return 'sent';
  }
  if (project.status !== 'Approved / Active' || !project.expirationDate) {
    return 'not_applicable';
  }
  const target = getMilestoneTargetDate(project.expirationDate, milestone);
  if (!target) return 'not_applicable';
  const today = getTodayLocal();
  return today.getTime() >= target.getTime() ? 'due' : 'upcoming';
}

/**
 * Returns milestones that are currently due or already sent for the stacked reminders column.
 */
export function getVisibleMilestones(project: IRBProject): ReminderMilestone[] {
  return MILESTONE_ORDER.filter((milestone) => {
    const state = getMilestoneState(project, milestone);
    return state === 'sent' || state === 'due';
  });
}

export function isExpiringWithinDays(project: IRBProject, maxDays: number): boolean {
  if (project.status !== 'Approved / Active' || !project.expirationDate) return false;
  const days = getDaysRemaining(project.expirationDate);
  return days !== null && days <= maxDays;
}

export function formatDisplayDate(isoDate: string | null): string {
  const parsed = parseLocalIsoDate(isoDate);
  if (!parsed) return 'Not applicable';
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortTimestamp(isoTimestamp: string | null): string {
  if (!isoTimestamp) return '';
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return isoTimestamp;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(Dr\.?|Prof\.?|Mr\.?|Ms\.?|Mrs\.?)\s+/i, '')
    .trim();
  if (!cleaned) return '??';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function sortProjectsByExpiration(
  projects: IRBProject[],
  direction: 'asc' | 'desc' = 'asc'
): IRBProject[] {
  const statusWeight: Record<IRBProject['status'], number> = {
    'Approved / Active': 0,
    'Under Review': 1,
    Preparation: 2,
  };

  return [...projects].sort((a, b) => {
    const aDate = parseLocalIsoDate(a.expirationDate);
    const bDate = parseLocalIsoDate(b.expirationDate);

    if (aDate && bDate) {
      const diff = aDate.getTime() - bDate.getTime();
      if (diff !== 0) {
        return direction === 'asc' ? diff : -diff;
      }
      return a.title.localeCompare(b.title);
    }

    // Always place projects with expiration dates ahead of undated protocols
    if (aDate && !bDate) return -1;
    if (!aDate && bDate) return 1;

    const statusDiff = statusWeight[a.status] - statusWeight[b.status];
    if (statusDiff !== 0) return statusDiff;
    return a.title.localeCompare(b.title);
  });
}

export function generateNextProtocolCode(projects: IRBProject[]): string {
  let maxNum = 0;
  for (const p of projects) {
    const match = /(\d+)$/.exec(p.protocolCode);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `PRJ-${String(maxNum + 1).padStart(4, '0')}`;
}

export function buildDefaultReminderEmail(
  project: IRBProject,
  milestone: ReminderMilestone
): { subject: string; body: string } {
  const label = MILESTONE_META[milestone].label;
  const formattedExp = formatDisplayDate(project.expirationDate);
  const daysLeft = getDaysRemaining(project.expirationDate);
  const timingNote =
    daysLeft === null
      ? ''
      : daysLeft < 0
      ? `(${Math.abs(daysLeft)} days overdue)`
      : daysLeft === 0
      ? '(expires today)'
      : `(${daysLeft} days remaining)`;

  const subject = `IRB Renewal Reminder (${label} Notice): ${project.title} [${project.protocolCode}]`;

  const body = [
    `Dear ${project.responsibleName || 'Research Team'},`,
    '',
    `This is your ${label.toLowerCase()} advance reminder regarding the upcoming Institutional Review Board (IRB) renewal deadline for the following protocol:`,
    '',
    `  Project Title: ${project.title}`,
    `  Protocol ID: ${project.protocolCode}`,
    `  PI Role: ${project.piRole}`,
    `  IRB Expiration Date: ${formattedExp} ${timingNote}`.trimEnd(),
    '',
    'Please review the renewal timeline specified in the IRB decision letter, prepare the continuing review packet, and submit it ahead of the deadline to avoid any lapse in approval.',
    '',
    'Kindly reply once the renewal submission has been uploaded to the IRB portal.',
    '',
    'Best regards,',
    'IRB Portfolio Management',
  ].join('\n');

  return { subject, body };
}

export function createSeedProjects(): IRBProject[] {
  const nowIso = new Date().toISOString();
  const past60 = new Date(Date.now() - 60 * 86400000).toISOString();
  const past140 = new Date(Date.now() - 140 * 86400000).toISOString();
  const past25 = new Date(Date.now() - 25 * 86400000).toISOString();

  return [
    {
      id: 'seed-prj-0005',
      protocolCode: 'PRJ-0005',
      title: 'Pediatric Nutrition Analysis',
      status: 'Approved / Active',
      responsibleName: 'Diana Evans',
      responsibleEmail: 'diana@university.edu',
      piRole: 'PI',
      expirationDate: addDaysToTodayIso(20),
      approvalDate: addDaysToTodayIso(-345),
      notes: 'Annual continuing review required; coordinate pediatric dietary consent addendum.',
      reminders: {
        '6m': { sent: true, sentAt: past140, sentTo: 'diana@university.edu' },
        '3m': { sent: true, sentAt: past60, sentTo: 'diana@university.edu' },
        '1m': { sent: false, sentAt: null, sentTo: null },
      },
      updatedAt: nowIso,
    },
    {
      id: 'seed-prj-0001',
      protocolCode: 'PRJ-0001',
      title: 'Neural Correlates of Memory',
      status: 'Approved / Active',
      responsibleName: 'Dr. Alice Smith',
      responsibleEmail: 'alice@university.edu',
      piRole: 'PI',
      expirationDate: addDaysToTodayIso(48),
      approvalDate: addDaysToTodayIso(-317),
      notes: 'fMRI cohort renewal pending updated participant safety screening log.',
      reminders: {
        '6m': { sent: true, sentAt: past140, sentTo: 'alice@university.edu' },
        '3m': { sent: false, sentAt: null, sentTo: null },
        '1m': { sent: false, sentAt: null, sentTo: null },
      },
      updatedAt: nowIso,
    },
    {
      id: 'seed-prj-0006',
      protocolCode: 'PRJ-0006',
      title: 'Exercise and Aging Project',
      status: 'Approved / Active',
      responsibleName: 'Frank Wright',
      responsibleEmail: 'frank@university.edu',
      piRole: 'PI',
      expirationDate: addDaysToTodayIso(110),
      approvalDate: addDaysToTodayIso(-255),
      notes: 'Bi-annual progress summary confirmed; next renewal cycle in progress.',
      reminders: {
        '6m': { sent: true, sentAt: past25, sentTo: 'frank@university.edu' },
        '3m': { sent: false, sentAt: null, sentTo: null },
        '1m': { sent: false, sentAt: null, sentTo: null },
      },
      updatedAt: nowIso,
    },
    {
      id: 'seed-prj-0002',
      protocolCode: 'PRJ-0002',
      title: 'Behavioral Study on Sleep Patterns',
      status: 'Approved / Active',
      responsibleName: 'Bob Johnson',
      responsibleEmail: 'bob@university.edu',
      piRole: 'Co-PI',
      expirationDate: addDaysToTodayIso(220),
      approvalDate: addDaysToTodayIso(-145),
      notes: 'Multi-site collaborative protocol; lead site coordinates primary IRB filings.',
      reminders: createDefaultReminders(),
      updatedAt: nowIso,
    },
    {
      id: 'seed-prj-0003',
      protocolCode: 'PRJ-0003',
      title: 'Cognitive Load in Virtual Reality',
      status: 'Under Review',
      responsibleName: 'Charlie Davis',
      responsibleEmail: 'charlie@university.edu',
      piRole: 'PI',
      expirationDate: null,
      approvalDate: addDaysToTodayIso(-18),
      notes: 'Submitted for expedited board review; awaiting minor consent wording feedback.',
      reminders: createDefaultReminders(),
      updatedAt: nowIso,
    },
    {
      id: 'seed-prj-0004',
      protocolCode: 'PRJ-0004',
      title: 'Longitudinal Stress Survey',
      status: 'Preparation',
      responsibleName: 'Dr. Alice Smith',
      responsibleEmail: 'alice@university.edu',
      piRole: 'Co-PI',
      expirationDate: null,
      approvalDate: null,
      notes: 'Drafting data de-identification plan and survey instrument before submission.',
      reminders: createDefaultReminders(),
      updatedAt: nowIso,
    },
  ];
}

export function loadProjectsFromLocalStorage(): IRBProject[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedProjects();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return createSeedProjects();
    }
    return parsed as IRBProject[];
  } catch {
    return createSeedProjects();
  }
}

export function saveProjectsToLocalStorage(projects: IRBProject[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch (err) {
    console.error('Failed to persist IRB projects to localStorage:', err);
  }
}
