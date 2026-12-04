import { DriveBackupMetadata, IRBProject, PIConsentProfile } from '../types/irb';
import { sanitizeIRBProjectList, sanitizePIProfile } from '../utils/irbHelpers';
import {
  clearWorkspaceAccessToken,
  getWorkspaceAccessToken,
  WORKSPACE_SCOPES,
} from './firebaseClient';

export const SCOPES = WORKSPACE_SCOPES;

export const DRIVE_BACKUP_FILENAME = 'IRB_Portfolio_Tracker_Data.json';

const EMAIL_REGEX =
  /^[^\s@<>()[\]\\,;:"\r\n]+@[^\s@<>()[\]\\,;:"\r\n]+\.[^\s@<>()[\]\\,;:"\r\n]+$/;
const DRIVE_FILE_ID_REGEX = /^[a-zA-Z0-9_-]{10,128}$/;

function validateAndSanitizeEmail(raw: string): string {
  if (/[\r\n]/.test(raw)) {
    throw new Error('Email address contains invalid line breaks.');
  }
  const cleaned = raw.trim();
  if (!EMAIL_REGEX.test(cleaned)) {
    throw new Error(`Invalid email address: "${cleaned}".`);
  }
  return cleaned;
}

export function parseAndValidateEmailList(raw: string): string[] {
  if (/[\r\n]/.test(raw)) {
    throw new Error('CC field contains invalid line breaks.');
  }
  const parts = raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.map((addr) => validateAndSanitizeEmail(addr));
}

function validateDriveFileId(fileId: string): string {
  const trimmed = fileId.trim();
  if (!DRIVE_FILE_ID_REGEX.test(trimmed)) {
    throw new Error('Invalid Google Drive file identifier.');
  }
  return encodeURIComponent(trimmed);
}

export async function findDriveBackupFile(): Promise<DriveBackupMetadata | null> {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new Error(
      'Click "Connect Google Drive" to check or manage your Drive backup file.'
    );
  }

  const query = encodeURIComponent(
    `name='${DRIVE_BACKUP_FILENAME}' and trashed=false`
  );
  const fields = encodeURIComponent('files(id,name,modifiedTime,size)');

  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=${fields}&orderBy=modifiedTime%20desc&pageSize=1`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (response.status === 401 || response.status === 403) {
    clearWorkspaceAccessToken();
    throw new Error(
      'Your Google Drive permission expired or was not granted. Click "Connect Google Drive" to try again.'
    );
  }

  if (!response.ok) {
    throw new Error(
      `Google Drive request failed (${response.status} ${response.statusText}).`
    );
  }

  const data = (await response.json()) as {
    files?: Array<{ id: string; name: string; modifiedTime: string; size?: string }>;
  };

  const first = data.files?.[0];
  if (!first) return null;

  return {
    fileId: first.id,
    fileName: first.name,
    modifiedTime: first.modifiedTime,
    size: first.size,
  };
}

export async function saveProjectsToDrive(
  projects: IRBProject[],
  existingFileId?: string | null,
  piProfile?: PIConsentProfile | null
): Promise<DriveBackupMetadata> {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new Error('Click "Connect Google Drive" before saving a backup.');
  }

  const boundary = '-------irb_portfolio_multipart_boundary_2026';
  const metadata = {
    name: DRIVE_BACKUP_FILENAME,
    mimeType: 'application/json',
  };

  const fileContent = JSON.stringify(
    {
      schemaVersion: 1,
      savedAt: new Date().toISOString(),
      projectCount: projects.length,
      piProfile: piProfile ?? null,
      projects,
    },
    null,
    2
  );

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${fileContent}\r\n` +
    `--${boundary}--`;

  const isUpdate = Boolean(existingFileId);
  const safeFileId = existingFileId ? validateDriveFileId(existingFileId) : '';
  const endpoint = isUpdate
    ? `https://www.googleapis.com/upload/drive/v3/files/${safeFileId}?uploadType=multipart&fields=id,name,modifiedTime,size`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size`;

  const response = await fetch(endpoint, {
    method: isUpdate ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (response.status === 401 || response.status === 403) {
    clearWorkspaceAccessToken();
    throw new Error(
      'Your Google Drive permission expired or was not granted. Click "Connect Google Drive" to try again.'
    );
  }

  if (!response.ok) {
    throw new Error(
      `Failed to save to Google Drive (${response.status} ${response.statusText}).`
    );
  }

  const saved = (await response.json()) as {
    id: string;
    name: string;
    modifiedTime: string;
    size?: string;
  };

  return {
    fileId: saved.id,
    fileName: saved.name,
    modifiedTime: saved.modifiedTime,
    size: saved.size,
  };
}

export async function loadProjectsFromDrive(
  fileId: string
): Promise<{
  projects: IRBProject[];
  piProfile?: PIConsentProfile | null;
  savedAt?: string;
}> {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new Error('Click "Connect Google Drive" before loading a backup.');
  }

  const safeFileId = validateDriveFileId(fileId);
  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${safeFileId}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (response.status === 401 || response.status === 403) {
    clearWorkspaceAccessToken();
    throw new Error(
      'Your Google Drive permission expired or was not granted. Click "Connect Google Drive" to try again.'
    );
  }

  if (!response.ok) {
    throw new Error(
      `Failed to load backup from Google Drive (${response.status} ${response.statusText}).`
    );
  }

  const parsed: unknown = await response.json();

  if (Array.isArray(parsed)) {
    const sanitized = sanitizeIRBProjectList(parsed);
    if (sanitized) return { projects: sanitized };
  }

  if (parsed && typeof parsed === 'object' && 'projects' in parsed) {
    const obj = parsed as {
      projects?: unknown;
      piProfile?: unknown;
      savedAt?: unknown;
    };
    const sanitized = sanitizeIRBProjectList(obj.projects);
    if (sanitized) {
      return {
        projects: sanitized,
        piProfile: sanitizePIProfile(obj.piProfile),
        savedAt: typeof obj.savedAt === 'string' ? obj.savedAt : undefined,
      };
    }
  }

  throw new Error(
    'The Google Drive backup file does not contain valid IRB project records.'
  );
}
