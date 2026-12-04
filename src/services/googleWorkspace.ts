import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { DriveBackupMetadata, IRBProject } from '../types/irb';

export const SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/drive.file',
];

export const DRIVE_BACKUP_FILENAME = 'IRB_Portfolio_Tracker_Data.json';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));

// In-memory OAuth access token cache only (never persisted to localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const googleSignIn = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain a Google Workspace access token. Please try again.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const logout = async (): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
};

/**
 * UTF-8 safe Base64URL encoding for Gmail API raw MIME payloads.
 */
function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeRfc2047Subject(subject: string): string {
  // Only encode if non-ASCII characters exist
  if (/^[\x20-\x7E]*$/.test(subject)) {
    return subject;
  }
  const bytes = new TextEncoder().encode(subject);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

export interface SendGmailPayload {
  to: string;
  cc?: string;
  subject: string;
  body: string;
}

export async function sendGmailReminder(payload: SendGmailPayload): Promise<{ id: string }> {
  const token = getAccessToken();
  if (!token) {
    throw new Error('Please sign in with Google to send emails through Gmail.');
  }

  const headers = [
    `To: ${payload.to.trim()}`,
    ...(payload.cc && payload.cc.trim() ? [`Cc: ${payload.cc.trim()}`] : []),
    `Subject: ${encodeRfc2047Subject(payload.subject.trim())}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
  ];

  const mimeMessage = `${headers.join('\r\n')}\r\n\r\n${payload.body}`;
  const raw = encodeBase64Url(mimeMessage);

  const response = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    }
  );

  if (response.status === 401 || response.status === 403) {
    cachedAccessToken = null;
    throw new Error(
      'Your Google session expired or lacks Gmail send permission. Please sign in with Google again.'
    );
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gmail API error (${response.status}): ${errText || response.statusText}`);
  }

  const data = (await response.json()) as { id: string };
  return data;
}

export async function findDriveBackupFile(): Promise<DriveBackupMetadata | null> {
  const token = getAccessToken();
  if (!token) {
    throw new Error('Please sign in with Google to access Google Drive.');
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
    cachedAccessToken = null;
    throw new Error(
      'Your Google session expired or lacks Drive permission. Please sign in with Google again.'
    );
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Google Drive error (${response.status}): ${errText || response.statusText}`);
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
  existingFileId?: string | null
): Promise<DriveBackupMetadata> {
  const token = getAccessToken();
  if (!token) {
    throw new Error('Please sign in with Google to save to Google Drive.');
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
  const endpoint = isUpdate
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart&fields=id,name,modifiedTime,size`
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
    cachedAccessToken = null;
    throw new Error(
      'Your Google session expired or lacks Drive permission. Please sign in with Google again.'
    );
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Failed to save to Google Drive (${response.status}): ${errText}`);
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
): Promise<{ projects: IRBProject[]; savedAt?: string }> {
  const token = getAccessToken();
  if (!token) {
    throw new Error('Please sign in with Google to load from Google Drive.');
  }

  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (response.status === 401 || response.status === 403) {
    cachedAccessToken = null;
    throw new Error(
      'Your Google session expired or lacks Drive permission. Please sign in with Google again.'
    );
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Failed to load backup from Google Drive (${response.status}): ${errText}`);
  }

  const parsed = (await response.json()) as
    | { projects?: IRBProject[]; savedAt?: string }
    | IRBProject[];

  if (Array.isArray(parsed)) {
    return { projects: parsed };
  }
  if (parsed && Array.isArray(parsed.projects)) {
    return { projects: parsed.projects, savedAt: parsed.savedAt };
  }

  throw new Error('The Google Drive backup file does not contain valid IRB project records.');
}
