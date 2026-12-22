import {
  IRBProject,
  MilestoneVisualState,
  PIConsentProfile,
  ReminderMilestone,
  ReminderRecord,
} from '../types/irb';
import type { Language } from '../i18n/translations';

export const STORAGE_KEY = 'irb_portfolio_projects_v1';
export const PI_PROFILE_STORAGE_KEY = 'irb_portfolio_pi_profile_v1';
export const CURRENT_CONSENT_VERSION = '1.0';

export const DEFAULT_PROJECT_CATEGORIES = [
  '觀察性研究',
  '新醫療器材',
  '其他',
] as const;

const CATEGORY_EN_MAP: Record<string, string> = {
  觀察性研究: 'Observational Study',
  新醫療器材: 'New Medical Device',
  其他: 'Other',
};

const CATEGORY_NORMALIZE_MAP: Record<string, string> = {
  'observational study': '觀察性研究',
  observational: '觀察性研究',
  'new medical device': '新醫療器材',
  'medical device': '新醫療器材',
  other: '其他',
};

export function normalizeProjectCategory(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 100);
  if (!trimmed) return '';
  const mapped = CATEGORY_NORMALIZE_MAP[trimmed.toLowerCase()];
  return mapped ?? trimmed;
}

export const DEFAULT_IRB_STATUSES = [
  'Approved / Active',
  'Under Review',
  'Amending',
  'Preparation',
  'Withdrawal',
  'Terminate',
] as const;

const STATUS_ZH_MAP: Record<string, string> = {
  'Approved / Active': '已核准／執行中',
  'Under Review': '審查中',
  Amending: '修正中',
  Preparation: '準備送審',
  Withdrawal: '撤案',
  Terminate: '結案',
};

const STATUS_EXACT_MAP: Record<string, string> = {
  'approved / active': 'Approved / Active',
  approved: 'Approved / Active',
  active: 'Approved / Active',
  '已核准／執行中': 'Approved / Active',
  '已核准/執行中': 'Approved / Active',
  已核准: 'Approved / Active',
  'under review': 'Under Review',
  審查中: 'Under Review',
  amending: 'Amending',
  amendment: 'Amending',
  修正中: 'Amending',
  變更中: 'Amending',
  preparation: 'Preparation',
  'in preparation': 'Preparation',
  準備送審: 'Preparation',
  withdrawal: 'Withdrawal',
  withdrawl: 'Withdrawal',
  withdrawn: 'Withdrawal',
  撤案: 'Withdrawal',
  撤回: 'Withdrawal',
  terminate: 'Terminate',
  terminated: 'Terminate',
  closed: 'Terminate',
  結案: 'Terminate',
  已結案: 'Terminate',
};

export function normalizeIRBStatus(raw: unknown): string {
  if (typeof raw !== 'string') return 'Preparation';
  const trimmed = raw.trim().slice(0, 80);
  if (!trimmed) return 'Preparation';
  const mapped = STATUS_EXACT_MAP[trimmed.toLowerCase()];
  return mapped ?? trimmed;
}

export function formatIRBStatus(
  status: string | null | undefined,
  language: Language = 'en'
): string {
  const cleaned = (status ?? '').trim();
  if (!cleaned) return '';
  const canonical = normalizeIRBStatus(cleaned);
  if (language === 'zh-TW' && STATUS_ZH_MAP[canonical]) {
    return STATUS_ZH_MAP[canonical];
  }
  return canonical;
}

export function formatProjectCategory(
  category: string | null | undefined,
  language: Language = 'en'
): string {
  const cleaned = (category ?? '').trim();
  if (!cleaned) return '';
  if (language === 'en' && CATEGORY_EN_MAP[cleaned]) {
    return CATEGORY_EN_MAP[cleaned];
  }
  return cleaned;
}

export const MONTHLY_MILESTONES: ReminderMilestone[] = [
  '6m',
  '3m',
  '2m',
  '1_5m',
  '1m',
];

export const WEEKLY_MILESTONES: ReminderMilestone[] = ['4w', '3w', '2w', '1w'];

export const MILESTONE_ORDER: ReminderMilestone[] = [
  ...MONTHLY_MILESTONES,
  ...WEEKLY_MILESTONES,
];

export const MILESTONE_META: Record<
  ReminderMilestone,
  { label: string; shortLabel: string; months: number; daysBefore?: number }
> = {
  '6m': { label: '6 Month', shortLabel: '6 M', months: 6 },
  '3m': { label: '3 Month', shortLabel: '3 M', months: 3 },
  '2m': { label: '2 Month', shortLabel: '2 M', months: 2 },
  '1_5m': {
    label: '1.5 Month (6 Weeks)',
    shortLabel: '1.5 M',
    months: 1.5,
    daysBefore: 42,
  },
  '1m': { label: '1 Month', shortLabel: '1 M', months: 1 },
  '4w': { label: '4 Weeks', shortLabel: '4 W', months: 0, daysBefore: 28 },
  '3w': { label: '3 Weeks', shortLabel: '3 W', months: 0, daysBefore: 21 },
  '2w': { label: '2 Weeks', shortLabel: '2 W', months: 0, daysBefore: 14 },
  '1w': { label: '1 Week', shortLabel: '1 W', months: 0, daysBefore: 7 },
};

export function createEmptyReminder(): ReminderRecord {
  return { sent: false, sentAt: null, sentTo: null };
}

export function createDefaultReminders(): Record<ReminderMilestone, ReminderRecord> {
  return {
    '6m': createEmptyReminder(),
    '3m': createEmptyReminder(),
    '2m': createEmptyReminder(),
    '1_5m': createEmptyReminder(),
    '1m': createEmptyReminder(),
    '4w': createEmptyReminder(),
    '3w': createEmptyReminder(),
    '2w': createEmptyReminder(),
    '1w': createEmptyReminder(),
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

function buildValidatedIsoDate(
  year: number,
  month: number,
  day: number
): string | null {
  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return formatLocalIsoDate(parsed);
}

/**
 * Normalize common date formats exported from Excel / Google Sheets into strict YYYY-MM-DD.
 * Supports:
 * - YYYY-MM-DD / YYYY/MM/DD / YYYY/M/D / YYYY.M.D (with optional timestamp suffix)
 * - YYYY年M月D日
 * - M/D/YYYY (default Excel US CSV export) and D/M/YYYY when first part > 12
 * - ROC (民國) YYY/M/D (e.g. 116/10/4 -> 2027-10-04)
 */
export function parseFlexibleIsoDate(
  raw: string | null | undefined
): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^'+/, '').trim();
  if (!cleaned) return null;

  // 1. YYYY-M-D, YYYY/M/D, YYYY.M.D (optional time component)
  const ymdMatch = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/.exec(
    cleaned
  );
  if (ymdMatch) {
    return buildValidatedIsoDate(
      Number(ymdMatch[1]),
      Number(ymdMatch[2]),
      Number(ymdMatch[3])
    );
  }

  // 2. Traditional Chinese YYYY年M月D日
  const zhMatch = /^(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日$/.exec(cleaned);
  if (zhMatch) {
    return buildValidatedIsoDate(
      Number(zhMatch[1]),
      Number(zhMatch[2]),
      Number(zhMatch[3])
    );
  }

  // 3. M/D/YYYY or D/M/YYYY (common when Excel reformats YYYY/MM/DD on CSV export)
  const mdyMatch = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:\s.*)?$/.exec(cleaned);
  if (mdyMatch) {
    const first = Number(mdyMatch[1]);
    const second = Number(mdyMatch[2]);
    const year = Number(mdyMatch[3]);
    if (first > 12 && second <= 12) {
      return buildValidatedIsoDate(year, second, first);
    }
    return buildValidatedIsoDate(year, first, second);
  }

  // 4. ROC (民國) YYY/M/D or 民國YYY年M月D日
  const rocMatch =
    /^(?:民國\s*)?(\d{2,3})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/.exec(cleaned);
  if (rocMatch) {
    const rocYear = Number(rocMatch[1]);
    if (rocYear >= 80 && rocYear <= 200) {
      return buildValidatedIsoDate(
        rocYear + 1911,
        Number(rocMatch[2]),
        Number(rocMatch[3])
      );
    }
  }

  return null;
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
  const meta = MILESTONE_META[milestone];
  if (meta.daysBefore !== undefined) {
    const target = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate());
    target.setDate(target.getDate() - meta.daysBefore);
    return target;
  }
  return subtractMonths(exp, meta.months);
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
 * Returns all 5 reminder milestones for Approved / Active projects,
 * or any already-sent milestones for other statuses.
 */
export function getVisibleMilestones(project: IRBProject): ReminderMilestone[] {
  if (project.status === 'Approved / Active') {
    return MILESTONE_ORDER;
  }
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

export function formatDisplayDate(
  isoDate: string | null,
  language: Language = 'en'
): string {
  const parsed = parseLocalIsoDate(isoDate);
  if (!parsed) return language === 'zh-TW' ? '不適用' : 'Not applicable';
  if (language === 'zh-TW') {
    return parsed.toLocaleDateString('zh-TW', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortTimestamp(
  isoTimestamp: string | null,
  language: Language = 'en'
): string {
  if (!isoTimestamp) return '';
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return isoTimestamp;
  if (language === 'zh-TW') {
    return d.toLocaleDateString('zh-TW', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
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

export function inferNameFromEmail(email: string): string {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return '';
  const localPart = trimmed.slice(0, atIndex);
  const tokens = localPart
    .split(/[._\-+]+/)
    .map((part) => part.replace(/\d+$/g, '').trim())
    .filter((part) => part.length > 0);
  if (tokens.length === 0) return '';
  return tokens
    .map((token) => token.charAt(0).toUpperCase() + token.slice(1).toLowerCase())
    .join(' ');
}

export function sortProjectsByExpiration(
  projects: IRBProject[],
  direction: 'asc' | 'desc' = 'asc'
): IRBProject[] {
  const statusWeight: Record<string, number> = {
    'Approved / Active': 0,
    'Under Review': 1,
    Amending: 2,
    Preparation: 3,
    Withdrawal: 4,
    Terminate: 5,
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

    const statusDiff =
      (statusWeight[a.status] ?? 6) - (statusWeight[b.status] ?? 6);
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
  milestone: ReminderMilestone,
  language: Language = 'en'
): { subject: string; body: string } {
  const formattedExp = formatDisplayDate(project.expirationDate, language);
  const daysLeft = getDaysRemaining(project.expirationDate);

  if (language === 'zh-TW') {
    const zhMilestoneLabel: Record<ReminderMilestone, string> = {
      '6m': '6 個月前',
      '3m': '3 個月前',
      '2m': '2 個月前',
      '1_5m': '1.5 個月前（6 週）',
      '1m': '1 個月前',
      '4w': '4 週前',
      '3w': '3 週前',
      '2w': '2 週前',
      '1w': '1 週前',
    };
    const label = zhMilestoneLabel[milestone];
    const roleLabel =
      project.piRole === 'PI' ? '計畫主持人 (PI)' : '協同主持人 (Co-PI)';
    const timingNote =
      daysLeft === null
        ? ''
        : daysLeft < 0
        ? `（已逾期 ${Math.abs(daysLeft)} 天）`
        : daysLeft === 0
        ? '（今日到期）'
        : `（剩餘 ${daysLeft} 天）`;

    const subject = `【IRB 續審提醒｜${label}】${project.title} [${project.protocolCode}]`;

    const body = [
      `${project.responsibleName || '研究團隊成員'} 您好：`,
      '',
      `此信件為人體試驗委員會（IRB）計畫到期前 ${label} 之續審提醒通知，計畫資訊如下：`,
      '',
      `  計畫名稱：${project.title}`,
      `  計畫編號：${project.protocolCode}`,
      `  角色：${roleLabel}`,
      ...(project.professorName
        ? [`  管理博士：${project.professorName}`]
        : []),
      `  IRB 有效期限：${formattedExp}${timingNote}`,
      '',
      '請確認 IRB 核准函上註明之期中報告／續審送件期限，並提早備妥相關申請資料上傳至 IRB 審查系統，以免影響計畫核准效期。',
      '',
      '完成續審送件後，煩請回覆此信告知，謝謝您的協助。',
      '',
      '順頌 研安',
      'IRB 計畫管理團隊',
    ].join('\n');

    return { subject, body };
  }

  const label = MILESTONE_META[milestone].label;
  const timingNote =
    daysLeft === null
      ? ''
      : daysLeft < 0
      ? `(${Math.abs(daysLeft)} days overdue)`
      : daysLeft === 0
      ? '(expires today)'
      : `(${daysLeft} days remaining)`;

  const subject = `IRB Renewal Reminder (${label}): ${project.title} [${project.protocolCode}]`;

  const body = [
    `Dear ${project.responsibleName || 'Research Team'},`,
    '',
    `This is your ${label.toLowerCase()} advance reminder regarding the upcoming Institutional Review Board (IRB) renewal deadline for the following protocol:`,
    '',
    `  Project Title: ${project.title}`,
    `  Protocol ID: ${project.protocolCode}`,
    `  Role: ${project.piRole}`,
    ...(project.professorName
      ? [`  Supervising Professor: ${project.professorName}`]
      : []),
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
      projectCategory: '觀察性研究',
      status: 'Approved / Active',
      responsibleName: 'Diana Evans',
      responsibleEmail: 'diana@university.edu',
      professorName: 'Prof. David Chen',
      professorEmail: 'prof.chen@university.edu',
      piRole: 'PI',
      expirationDate: addDaysToTodayIso(20),
      approvalDate: addDaysToTodayIso(-345),
      notes: 'Annual continuing review required; coordinate pediatric dietary consent addendum.',
      reminders: {
        '6m': { sent: true, sentAt: past140, sentTo: 'diana@university.edu' },
        '3m': { sent: true, sentAt: past60, sentTo: 'diana@university.edu' },
        '2m': { sent: true, sentAt: past25, sentTo: 'diana@university.edu' },
        '1_5m': { sent: false, sentAt: null, sentTo: null },
        '1m': { sent: false, sentAt: null, sentTo: null },
        '4w': { sent: false, sentAt: null, sentTo: null },
        '3w': { sent: false, sentAt: null, sentTo: null },
        '2w': { sent: false, sentAt: null, sentTo: null },
        '1w': { sent: false, sentAt: null, sentTo: null },
      },
      updatedAt: nowIso,
    },
    {
      id: 'seed-prj-0001',
      protocolCode: 'PRJ-0001',
      title: 'Neural Correlates of Memory',
      projectCategory: '新醫療器材',
      status: 'Approved / Active',
      responsibleName: 'Dr. Alice Smith',
      responsibleEmail: 'alice@university.edu',
      professorName: 'Prof. Margaret Lin',
      professorEmail: 'prof.lin@university.edu',
      piRole: 'PI',
      expirationDate: addDaysToTodayIso(48),
      approvalDate: addDaysToTodayIso(-317),
      notes: 'fMRI cohort renewal pending updated participant safety screening log.',
      reminders: {
        '6m': { sent: true, sentAt: past140, sentTo: 'alice@university.edu' },
        '3m': { sent: false, sentAt: null, sentTo: null },
        '2m': { sent: false, sentAt: null, sentTo: null },
        '1_5m': { sent: false, sentAt: null, sentTo: null },
        '1m': { sent: false, sentAt: null, sentTo: null },
        '4w': { sent: false, sentAt: null, sentTo: null },
        '3w': { sent: false, sentAt: null, sentTo: null },
        '2w': { sent: false, sentAt: null, sentTo: null },
        '1w': { sent: false, sentAt: null, sentTo: null },
      },
      updatedAt: nowIso,
    },
    {
      id: 'seed-prj-0006',
      protocolCode: 'PRJ-0006',
      title: 'Exercise and Aging Project',
      projectCategory: '觀察性研究',
      status: 'Approved / Active',
      responsibleName: 'Frank Wright',
      responsibleEmail: 'frank@university.edu',
      professorName: 'Prof. David Chen',
      professorEmail: 'prof.chen@university.edu',
      piRole: 'PI',
      expirationDate: addDaysToTodayIso(110),
      approvalDate: addDaysToTodayIso(-255),
      notes: 'Bi-annual progress summary confirmed; next renewal cycle in progress.',
      reminders: {
        '6m': { sent: true, sentAt: past25, sentTo: 'frank@university.edu' },
        '3m': { sent: false, sentAt: null, sentTo: null },
        '2m': { sent: false, sentAt: null, sentTo: null },
        '1_5m': { sent: false, sentAt: null, sentTo: null },
        '1m': { sent: false, sentAt: null, sentTo: null },
        '4w': { sent: false, sentAt: null, sentTo: null },
        '3w': { sent: false, sentAt: null, sentTo: null },
        '2w': { sent: false, sentAt: null, sentTo: null },
        '1w': { sent: false, sentAt: null, sentTo: null },
      },
      updatedAt: nowIso,
    },
    {
      id: 'seed-prj-0002',
      protocolCode: 'PRJ-0002',
      title: 'Behavioral Study on Sleep Patterns',
      projectCategory: '觀察性研究',
      status: 'Approved / Active',
      responsibleName: 'Bob Johnson',
      responsibleEmail: 'bob@university.edu',
      professorName: 'Prof. Robert Huang',
      professorEmail: 'prof.huang@university.edu',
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
      projectCategory: '新醫療器材',
      status: 'Under Review',
      responsibleName: 'Charlie Davis',
      responsibleEmail: 'charlie@university.edu',
      professorName: 'Prof. Margaret Lin',
      professorEmail: 'prof.lin@university.edu',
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
      projectCategory: '其他',
      status: 'Preparation',
      responsibleName: 'Dr. Alice Smith',
      responsibleEmail: 'alice@university.edu',
      professorName: 'Prof. Robert Huang',
      professorEmail: 'prof.huang@university.edu',
      piRole: 'Co-PI',
      expirationDate: null,
      approvalDate: null,
      notes: 'Drafting data de-identification plan and survey instrument before submission.',
      reminders: createDefaultReminders(),
      updatedAt: nowIso,
    },
  ];
}

const VALID_PI_ROLES = new Set<IRBProject['piRole']>(['PI', 'Co-PI']);

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeReminderRecord(raw: unknown): ReminderRecord {
  if (!raw || typeof raw !== 'object') {
    return createEmptyReminder();
  }
  const obj = raw as Record<string, unknown>;
  const sent = Boolean(obj.sent);
  const sentAt =
    sent && typeof obj.sentAt === 'string' && obj.sentAt.trim()
      ? obj.sentAt.trim().slice(0, 64)
      : null;
  const sentTo =
    sent && typeof obj.sentTo === 'string' && obj.sentTo.trim()
      ? obj.sentTo.trim().slice(0, 254)
      : null;
  return { sent, sentAt, sentTo };
}

export function sanitizeIRBProject(raw: unknown, fallbackIndex = 0): IRBProject | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  const title = clampString(obj.title, 500);
  if (!title) return null;

  const status = normalizeIRBStatus(obj.status);

  const roleCandidate = clampString(obj.piRole, 20) as IRBProject['piRole'];
  const piRole: IRBProject['piRole'] = VALID_PI_ROLES.has(roleCandidate)
    ? roleCandidate
    : 'PI';

  const rawExp = clampString(obj.expirationDate, 32);
  const expirationDate = rawExp ? parseFlexibleIsoDate(rawExp) : null;

  const rawApproval = clampString(obj.approvalDate, 32);
  const approvalDate = rawApproval ? parseFlexibleIsoDate(rawApproval) : null;

  const rawReminders =
    obj.reminders && typeof obj.reminders === 'object'
      ? (obj.reminders as Record<string, unknown>)
      : {};

  return {
    id:
      clampString(obj.id, 120) ||
      `prj-${Date.now()}-${fallbackIndex}-${Math.random().toString(36).slice(2, 7)}`,
    protocolCode:
      clampString(obj.protocolCode, 60) ||
      `PRJ-${String(fallbackIndex + 1).padStart(4, '0')}`,
    title,
    projectCategory: normalizeProjectCategory(obj.projectCategory),
    status,
    responsibleName: clampString(obj.responsibleName, 160) || 'Unassigned',
    responsibleEmail: clampString(obj.responsibleEmail, 254),
    professorName: clampString(obj.professorName, 160),
    professorEmail: clampString(obj.professorEmail, 254),
    piRole,
    expirationDate,
    approvalDate,
    notes: clampString(obj.notes, 2000),
    reminders: {
      '6m': sanitizeReminderRecord(rawReminders['6m']),
      '3m': sanitizeReminderRecord(rawReminders['3m']),
      '2m': sanitizeReminderRecord(rawReminders['2m']),
      '1_5m': sanitizeReminderRecord(rawReminders['1_5m']),
      '1m': sanitizeReminderRecord(rawReminders['1m']),
      '4w': sanitizeReminderRecord(rawReminders['4w']),
      '3w': sanitizeReminderRecord(rawReminders['3w']),
      '2w': sanitizeReminderRecord(rawReminders['2w']),
      '1w': sanitizeReminderRecord(rawReminders['1w']),
    },
    updatedAt: clampString(obj.updatedAt, 64) || new Date().toISOString(),
  };
}

export function sanitizeIRBProjectList(raw: unknown): IRBProject[] | null {
  if (!Array.isArray(raw)) return null;
  const sanitized: IRBProject[] = [];
  const limit = Math.min(raw.length, 5000);
  for (let i = 0; i < limit; i++) {
    const project = sanitizeIRBProject(raw[i], i);
    if (project) sanitized.push(project);
  }
  return sanitized;
}

export function loadProjectsFromLocalStorage(): IRBProject[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedProjects();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed: unknown = JSON.parse(raw);
    const sanitized = sanitizeIRBProjectList(parsed);
    if (!sanitized) {
      return createSeedProjects();
    }
    return sanitized;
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

export function sanitizePIProfile(raw: unknown): PIConsentProfile | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const ownerId = clampString(obj.ownerId, 128) || undefined;
  const username = clampString(obj.username, 80) || 'pi-user';
  const piName = clampString(obj.piName, 160);
  const piEmail = clampString(obj.piEmail, 254);
  const institution = clampString(obj.institution, 200);
  const consented = obj.consented === true;
  const consentedAt = clampString(obj.consentedAt, 64);
  const consentVersion = clampString(obj.consentVersion, 20) || CURRENT_CONSENT_VERSION;

  if (!piName || !consented || !consentedAt) return null;

  return {
    ownerId,
    username,
    piName,
    piEmail,
    institution,
    consented: true,
    consentedAt,
    consentVersion,
  };
}

export function loadPIProfileFromLocalStorage(): PIConsentProfile | null {
  try {
    const raw = window.localStorage.getItem(PI_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return sanitizePIProfile(parsed);
  } catch {
    return null;
  }
}

export function savePIProfileToLocalStorage(profile: PIConsentProfile | null): void {
  try {
    if (!profile) {
      window.localStorage.removeItem(PI_PROFILE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(PI_PROFILE_STORAGE_KEY, JSON.stringify(profile));
    }
  } catch (err) {
    console.error('Failed to persist PI profile to localStorage:', err);
  }
}

const SINGLE_EMAIL_REGEX = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

export function parseAndValidateEmailList(raw: string): string[] {
  if (/[\r\n]/.test(raw)) {
    throw new Error('CC field contains invalid line breaks.');
  }
  const parts = raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  if (parts.length > 20) {
    throw new Error('Please enter 20 or fewer CC email addresses.');
  }

  for (const email of parts) {
    if (email.length > 254 || !SINGLE_EMAIL_REGEX.test(email)) {
      throw new Error(`Invalid CC email address: ${email}`);
    }
  }

  return parts;
}

