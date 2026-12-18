import { IRBProject, IRBStatus, PIRole } from '../types/irb';
import { createDefaultReminders, formatLocalIsoDate, parseLocalIsoDate } from './irbHelpers';

export const CSV_HEADERS = [
  'protocolCode',
  'title',
  'status',
  'piRole',
  'responsibleName',
  'responsibleEmail',
  'professorName',
  'professorEmail',
  'expirationDate',
  'approvalDate',
  'notes',
  'reminder6mSent',
  'reminder6mSentAt',
  'reminder3mSent',
  'reminder3mSentAt',
  'reminder2mSent',
  'reminder2mSentAt',
  'reminder1_5mSent',
  'reminder1_5mSentAt',
  'reminder1mSent',
  'reminder1mSentAt',
] as const;

export const CSV_COLUMN_REFERENCE: Array<{
  column: string;
  required: boolean;
  format: string;
}> = [
  { column: 'protocolCode', required: false, format: 'e.g. PRJ-0001 (auto-generated if blank)' },
  { column: 'title', required: true, format: 'Project name / study title' },
  { column: 'status', required: false, format: 'Approved / Active | Under Review | Preparation' },
  { column: 'piRole', required: false, format: 'PI | Co-PI' },
  { column: 'responsibleName', required: false, format: 'Assistant name' },
  { column: 'responsibleEmail', required: false, format: 'Assistant email for 6 / 3 / 2 / 1.5 / 1-month reminders' },
  { column: 'professorName', required: false, format: 'Supervising professor name (optional)' },
  { column: 'professorEmail', required: false, format: "Professor's email (optional)" },
  { column: 'expirationDate', required: false, format: 'YYYY-MM-DD (blank if not approved yet)' },
  { column: 'approvalDate', required: false, format: 'YYYY-MM-DD (optional)' },
  { column: 'notes', required: false, format: 'IRB decision timeline or remarks' },
  { column: 'reminder6mSent / 3m / 2m / 1_5m / 1m', required: false, format: 'true | false (defaults to false)' },
  { column: 'reminder6mSentAt / 3m / 2m / 1_5m / 1m', required: false, format: 'ISO timestamp or blank' },
];

export const MAX_CSV_FILE_BYTES = 5 * 1024 * 1024; // 5 MB safety cap
export const MAX_CSV_ROWS = 5000;

function escapeCsvCell(value: string | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula triggers (=, +, -, @, tab, CR) so exported CSVs are safe in Excel/Sheets
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function serializeProjectsToCsv(projects: IRBProject[]): string {
  const headerLine = CSV_HEADERS.join(',');
  const rows = projects.map((p) =>
    [
      p.protocolCode,
      p.title,
      p.status,
      p.piRole,
      p.responsibleName,
      p.responsibleEmail,
      p.professorName ?? '',
      p.professorEmail ?? '',
      p.expirationDate ?? '',
      p.approvalDate ?? '',
      p.notes,
      p.reminders['6m'].sent ? 'true' : 'false',
      p.reminders['6m'].sentAt ?? '',
      p.reminders['3m'].sent ? 'true' : 'false',
      p.reminders['3m'].sentAt ?? '',
      p.reminders['2m'].sent ? 'true' : 'false',
      p.reminders['2m'].sentAt ?? '',
      p.reminders['1_5m'].sent ? 'true' : 'false',
      p.reminders['1_5m'].sentAt ?? '',
      p.reminders['1m'].sent ? 'true' : 'false',
      p.reminders['1m'].sentAt ?? '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headerLine, ...rows].join('\r\n');
}

export function serializeEmptyCsvTemplate(): string {
  return `${CSV_HEADERS.join(',')}\r\n`;
}

function downloadCsvFile(csvContent: string, filename: string): string {
  // Include UTF-8 BOM so Microsoft Excel and Google Sheets open Unicode cleanly
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}

export function triggerCsvDownload(projects: IRBProject[]): string {
  const csv = serializeProjectsToCsv(projects);
  const filename = `irb-projects-backup-${formatLocalIsoDate(new Date())}.csv`;
  return downloadCsvFile(csv, filename);
}

export function triggerEmptyCsvTemplateDownload(): string {
  const csv = serializeEmptyCsvTemplate();
  return downloadCsvFile(csv, 'irb-projects-empty-template.csv');
}

/**
 * RFC-4180 compliant CSV parser handling quoted fields, embedded commas, and newlines.
 */
function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const normalized = text.replace(/^\uFEFF/, ''); // Strip UTF-8 BOM

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((val) => val.length > 0));
}

function normalizeStatus(raw: string): IRBStatus {
  const lower = raw.toLowerCase();
  if (lower.includes('approv') || lower.includes('active') || lower.includes('pass')) {
    return 'Approved / Active';
  }
  if (lower.includes('review')) {
    return 'Under Review';
  }
  return 'Preparation';
}

function normalizePIRole(raw: string): PIRole {
  return raw.toLowerCase().includes('co') ? 'Co-PI' : 'PI';
}

function parseBool(raw: string | undefined): boolean {
  if (!raw) return false;
  const v = raw.trim().toLowerCase();
  return v === 'true' || v === 'yes' || v === '1' || v === 'sent';
}

export function parseProjectsFromCsv(csvText: string): {
  projects: IRBProject[];
  warnings: string[];
} {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    return {
      projects: [],
      warnings: ['CSV file must contain a header row and at least one project row.'],
    };
  }

  const headers = matrix[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const colIndex = (aliases: string[]): number => {
    for (const alias of aliases) {
      const idx = headers.indexOf(alias);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const idxCode = colIndex(['protocolcode', 'protocolid', 'id', 'code', 'irbnumber']);
  const idxTitle = colIndex(['title', 'projectname', 'project', 'name', 'studytitle']);
  const idxStatus = colIndex(['status', 'irbstatus', 'stage']);
  const idxRole = colIndex(['pirole', 'role', 'investigatorrole']);
  const idxRespName = colIndex([
    'responsiblename',
    'assistantname',
    'assistant',
    'researchassistant',
    'responsible',
    'contact',
    'lead',
  ]);
  const idxRespEmail = colIndex([
    'responsibleemail',
    'assistantemail',
    'email',
    'contactemail',
  ]);
  const idxProfName = colIndex([
    'professorname',
    'professor',
    'supervisingprofessor',
    'supervisor',
    'advisor',
    'advisorname',
  ]);
  const idxProfEmail = colIndex([
    'professoremail',
    'supervisoremail',
    'advisoremail',
  ]);
  const idxExp = colIndex(['expirationdate', 'expiration', 'expirydate', 'deadline']);
  const idxApproval = colIndex(['approvaldate', 'submissiondate', 'approved']);
  const idxNotes = colIndex(['notes', 'remarks', 'timeline']);
  const idx6m = colIndex(['reminder6msent', '6msent', '6month']);
  const idx6mAt = colIndex(['reminder6msentat', '6msentat']);
  const idx3m = colIndex(['reminder3msent', '3msent', '3month']);
  const idx3mAt = colIndex(['reminder3msentat', '3msentat']);
  const idx2m = colIndex(['reminder2msent', '2msent', '2month']);
  const idx2mAt = colIndex(['reminder2msentat', '2msentat']);
  const idx1_5m = colIndex(['reminder15msent', '15msent', '6weekssent', '6weeks']);
  const idx1_5mAt = colIndex(['reminder15msentat', '15msentat', '6weekssentat']);
  const idx1m = colIndex(['reminder1msent', '1msent', '1month']);
  const idx1mAt = colIndex(['reminder1msentat', '1msentat']);

  const warnings: string[] = [];
  const projects: IRBProject[] = [];
  const nowIso = new Date().toISOString();

  if (idxTitle === -1) {
    warnings.push('Could not find a "title" or "projectName" column header.');
    return { projects: [], warnings };
  }

  const rowLimit = Math.min(matrix.length, MAX_CSV_ROWS + 1);
  if (matrix.length > MAX_CSV_ROWS + 1) {
    warnings.push(
      `CSV exceeded the ${MAX_CSV_ROWS}-row safety limit; only the first ${MAX_CSV_ROWS} projects were parsed.`
    );
  }

  for (let i = 1; i < rowLimit; i++) {
    const r = matrix[i];
    const get = (idx: number, maxLen = 500) =>
      idx >= 0 && idx < r.length ? r[idx].trim().slice(0, maxLen) : '';

    const title = get(idxTitle, 500);
    if (!title) {
      warnings.push(`Row ${i + 1}: Skipped because Project Title is empty.`);
      continue;
    }

    const rawExp = get(idxExp);
    const validExp = rawExp && parseLocalIsoDate(rawExp) ? rawExp : null;
    if (rawExp && !validExp) {
      warnings.push(
        `Row ${i + 1} (${title}): Expiration date "${rawExp}" ignored (expected YYYY-MM-DD).`
      );
    }

    const rawApproval = get(idxApproval);
    const validApproval =
      rawApproval && parseLocalIsoDate(rawApproval) ? rawApproval : null;

    const reminders = createDefaultReminders();
    const email = get(idxRespEmail);

    const s6 = parseBool(get(idx6m));
    const s3 = parseBool(get(idx3m));
    const s2 = parseBool(get(idx2m));
    const s1_5 = parseBool(get(idx1_5m));
    const s1 = parseBool(get(idx1m));

    reminders['6m'] = {
      sent: s6,
      sentAt: s6 ? get(idx6mAt) || nowIso : null,
      sentTo: s6 ? email || null : null,
    };
    reminders['3m'] = {
      sent: s3,
      sentAt: s3 ? get(idx3mAt) || nowIso : null,
      sentTo: s3 ? email || null : null,
    };
    reminders['2m'] = {
      sent: s2,
      sentAt: s2 ? get(idx2mAt) || nowIso : null,
      sentTo: s2 ? email || null : null,
    };
    reminders['1_5m'] = {
      sent: s1_5,
      sentAt: s1_5 ? get(idx1_5mAt) || nowIso : null,
      sentTo: s1_5 ? email || null : null,
    };
    reminders['1m'] = {
      sent: s1,
      sentAt: s1 ? get(idx1mAt) || nowIso : null,
      sentTo: s1 ? email || null : null,
    };

    projects.push({
      id: `csv-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      protocolCode: get(idxCode) || `PRJ-${String(i).padStart(4, '0')}`,
      title,
      status: normalizeStatus(get(idxStatus)),
      piRole: normalizePIRole(get(idxRole)),
      responsibleName: get(idxRespName, 160) || 'Unassigned',
      responsibleEmail: email.slice(0, 254),
      professorName: get(idxProfName, 160),
      professorEmail: get(idxProfEmail, 254),
      expirationDate: validExp,
      approvalDate: validApproval,
      notes: get(idxNotes),
      reminders,
      updatedAt: nowIso,
    });
  }

  return { projects, warnings };
}
