import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  IRBProject,
  PIConsentProfile,
  ReminderMilestone,
  ReminderRecord,
} from '../types/irb';
import {
  CURRENT_CONSENT_VERSION,
  sanitizeIRBProject,
  sanitizePIProfile,
} from '../utils/irbHelpers';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/drive.file',
];

const SAFE_DOC_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export const firebaseApp = initializeApp(firebaseConfig);
export const piAuth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

// In-memory OAuth access token cache only (never persisted to localStorage/sessionStorage)
let cachedWorkspaceAccessToken: string | null = null;
const tokenListeners = new Set<(token: string | null) => void>();

function notifyWorkspaceTokenChange() {
  for (const listener of tokenListeners) {
    listener(cachedWorkspaceAccessToken);
  }
}

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceAccessToken;
}

export function clearWorkspaceAccessToken(): void {
  if (cachedWorkspaceAccessToken !== null) {
    cachedWorkspaceAccessToken = null;
    notifyWorkspaceTokenChange();
  }
}

export function subscribeWorkspaceToken(
  listener: (token: string | null) => void
): () => void {
  tokenListeners.add(listener);
  listener(cachedWorkspaceAccessToken);
  return () => {
    tokenListeners.delete(listener);
  };
}

// --- Startup Firestore Connection Validation ---
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

// --- Structured Firestore Error Handler ---
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: piAuth.currentUser?.uid,
      email: piAuth.currentUser?.email,
      emailVerified: piAuth.currentUser?.emailVerified,
      isAnonymous: piAuth.currentUser?.isAnonymous,
      tenantId: piAuth.currentUser?.tenantId,
      providerInfo:
        piAuth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function extractDisplayUsername(
  authEmail: string | null | undefined,
  uid?: string
): string {
  const raw = (authEmail ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._@-]/g, '');
  if (raw.length >= 3) {
    return raw.slice(0, 80);
  }
  const suffix = (uid ?? 'user').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'user';
  return `pi-${suffix}`;
}

export function mapAuthError(err: unknown): { message: string } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return {
        message: 'Google sign-in was cancelled before completing.',
      };
    case 'auth/popup-blocked':
      return {
        message: 'Pop-up was blocked by your browser. Please allow pop-ups and try again.',
      };
    case 'auth/too-many-requests':
      return {
        message: 'Too many sign-in attempts. Please wait a moment and try again.',
      };
    default:
      return {
        message:
          err instanceof Error
            ? err.message
            : 'Sign-in could not be completed. Please try again.',
      };
  }
}

// --- PI Authentication (Single Unified Google Sign-In + Workspace Scopes) ---
export function subscribePIAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(piAuth, (user) => {
    if (!user) {
      clearWorkspaceAccessToken();
    }
    callback(user);
  });
}

function buildGoogleWorkspaceProvider(options?: {
  selectAccount?: boolean;
  loginHint?: string | null;
}) {
  const provider = new GoogleAuthProvider();
  WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));
  const customParams: Record<string, string> = {};
  if (options?.selectAccount) {
    customParams.prompt = 'select_account';
  }
  if (options?.loginHint) {
    customParams.login_hint = options.loginHint;
  }
  if (Object.keys(customParams).length > 0) {
    provider.setCustomParameters(customParams);
  }
  return provider;
}

export async function loginPIWithGoogleAccount(): Promise<User> {
  const provider = buildGoogleWorkspaceProvider({ selectAccount: true });
  const credentialResult = await signInWithPopup(piAuth, provider);
  const oauthCredential = GoogleAuthProvider.credentialFromResult(credentialResult);
  cachedWorkspaceAccessToken = oauthCredential?.accessToken ?? null;
  notifyWorkspaceTokenChange();
  return credentialResult.user;
}

/**
 * Refreshes the in-memory Gmail & Drive OAuth access token for the already signed-in PI
 * (only needed after a full page reload or 1-hour token expiration).
 */
export async function refreshWorkspaceAccessToken(): Promise<{
  user: User;
  accessToken: string;
}> {
  const currentEmail = piAuth.currentUser?.email ?? null;
  const provider = buildGoogleWorkspaceProvider({
    selectAccount: !currentEmail,
    loginHint: currentEmail,
  });
  const credentialResult = await signInWithPopup(piAuth, provider);
  const oauthCredential = GoogleAuthProvider.credentialFromResult(credentialResult);
  if (!oauthCredential?.accessToken) {
    throw new Error('Could not refresh Gmail & Drive permission. Please try again.');
  }
  cachedWorkspaceAccessToken = oauthCredential.accessToken;
  notifyWorkspaceTokenChange();
  return { user: credentialResult.user, accessToken: cachedWorkspaceAccessToken };
}

export async function logoutPIAccount(): Promise<void> {
  clearWorkspaceAccessToken();
  await signOut(piAuth);
}

// --- Firestore PI Profile CRUD ---
function makeSafeDocId(rawId: string | undefined): string {
  const cleaned = (rawId ?? '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  if (cleaned && SAFE_DOC_ID_PATTERN.test(cleaned)) {
    return cleaned;
  }
  return `prj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function serializeRemindersForFirestore(
  reminders: Record<ReminderMilestone, ReminderRecord>
) {
  const cleanRec = (r: ReminderRecord | undefined) => ({
    sent: Boolean(r?.sent),
    sentAt: r?.sent && r.sentAt ? r.sentAt.slice(0, 64) : '',
    sentTo: r?.sent && r.sentTo ? r.sentTo.slice(0, 254) : '',
  });
  return {
    '6m': cleanRec(reminders['6m']),
    '3m': cleanRec(reminders['3m']),
    '1m': cleanRec(reminders['1m']),
  };
}

function serializeProjectPayload(uid: string, project: IRBProject, isCreate: boolean) {
  const base = {
    protocolCode: project.protocolCode.trim().slice(0, 60) || 'PRJ-0001',
    title: project.title.trim().slice(0, 500),
    status: project.status,
    responsibleName: project.responsibleName.trim().slice(0, 160) || 'Unassigned',
    responsibleEmail: project.responsibleEmail.trim().slice(0, 254),
    piRole: project.piRole,
    expirationDate: project.expirationDate ? project.expirationDate.slice(0, 20) : '',
    approvalDate: project.approvalDate ? project.approvalDate.slice(0, 20) : '',
    notes: project.notes.trim().slice(0, 2000),
    reminders: serializeRemindersForFirestore(project.reminders),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    return {
      ownerId: uid,
      ...base,
      createdAt: serverTimestamp(),
    };
  }
  return base;
}

export async function fetchPIProfileDoc(uid: string): Promise<PIConsentProfile | null> {
  const path = `piProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'piProfiles', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return sanitizePIProfile({
      ownerId: data.ownerId,
      username: data.username,
      piName: data.piName,
      piEmail: data.piEmail,
      institution: data.institution,
      consented: data.consented,
      consentedAt: data.consentedAt,
      consentVersion: data.consentVersion,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createPIProfileDoc(
  uid: string,
  profile: PIConsentProfile
): Promise<void> {
  const path = `piProfiles/${uid}`;
  try {
    await setDoc(doc(db, 'piProfiles', uid), {
      ownerId: uid,
      username: profile.username.trim().slice(0, 80),
      piName: profile.piName.trim().slice(0, 160),
      piEmail: profile.piEmail.trim().slice(0, 254),
      institution: profile.institution.trim().slice(0, 200),
      consented: true,
      consentVersion: profile.consentVersion.slice(0, 20) || CURRENT_CONSENT_VERSION,
      consentedAt: profile.consentedAt.slice(0, 64),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updatePIProfileDoc(
  uid: string,
  profile: PIConsentProfile
): Promise<void> {
  const path = `piProfiles/${uid}`;
  try {
    await updateDoc(doc(db, 'piProfiles', uid), {
      piName: profile.piName.trim().slice(0, 160),
      piEmail: profile.piEmail.trim().slice(0, 254),
      institution: profile.institution.trim().slice(0, 200),
      consented: true,
      consentVersion: profile.consentVersion.slice(0, 20) || CURRENT_CONSENT_VERSION,
      consentedAt: profile.consentedAt.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Firestore Per-PI Isolated Projects CRUD ---
export function subscribeToPIProjects(
  uid: string,
  onProjects: (projects: IRBProject[]) => void,
  onError?: (err: Error) => void
) {
  const path = `piProfiles/${uid}/projects`;
  const q = query(collection(db, 'piProfiles', uid, 'projects'), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: IRBProject[] = [];
      snapshot.docs.forEach((docSnap, idx) => {
        const data = docSnap.data();
        const updatedAt =
          data.updatedAt instanceof Timestamp
            ? data.updatedAt.toDate().toISOString()
            : typeof data.updatedAt === 'string'
            ? data.updatedAt
            : new Date().toISOString();

        const sanitized = sanitizeIRBProject(
          {
            id: docSnap.id,
            protocolCode: data.protocolCode,
            title: data.title,
            status: data.status,
            responsibleName: data.responsibleName,
            responsibleEmail: data.responsibleEmail,
            piRole: data.piRole,
            expirationDate: data.expirationDate || null,
            approvalDate: data.approvalDate || null,
            notes: data.notes,
            reminders: data.reminders,
            updatedAt,
          },
          idx
        );
        if (sanitized) list.push(sanitized);
      });
      onProjects(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createPIProjectDoc(
  uid: string,
  project: IRBProject
): Promise<string> {
  const docId = makeSafeDocId(project.id);
  const path = `piProfiles/${uid}/projects/${docId}`;
  try {
    await setDoc(
      doc(db, 'piProfiles', uid, 'projects', docId),
      serializeProjectPayload(uid, project, true)
    );
    return docId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updatePIProjectDoc(
  uid: string,
  project: IRBProject
): Promise<void> {
  const docId = makeSafeDocId(project.id);
  const path = `piProfiles/${uid}/projects/${docId}`;
  try {
    await updateDoc(
      doc(db, 'piProfiles', uid, 'projects', docId),
      serializeProjectPayload(uid, project, false)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updatePIProjectRemindersDoc(
  uid: string,
  projectId: string,
  reminders: Record<ReminderMilestone, ReminderRecord>
): Promise<void> {
  const docId = makeSafeDocId(projectId);
  const path = `piProfiles/${uid}/projects/${docId}`;
  try {
    await updateDoc(doc(db, 'piProfiles', uid, 'projects', docId), {
      reminders: serializeRemindersForFirestore(reminders),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePIProjectDoc(uid: string, projectId: string): Promise<void> {
  const docId = makeSafeDocId(projectId);
  const path = `piProfiles/${uid}/projects/${docId}`;
  try {
    await deleteDoc(doc(db, 'piProfiles', uid, 'projects', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function batchCreatePIProjects(
  uid: string,
  projects: IRBProject[]
): Promise<void> {
  const path = `piProfiles/${uid}/projects`;
  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < projects.length; i += CHUNK_SIZE) {
      const chunk = projects.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const proj of chunk) {
        const docId = makeSafeDocId(proj.id);
        batch.set(
          doc(db, 'piProfiles', uid, 'projects', docId),
          serializeProjectPayload(uid, proj, true)
        );
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function batchReplaceAllPIProjects(
  uid: string,
  existingProjects: IRBProject[],
  incomingProjects: IRBProject[]
): Promise<void> {
  const path = `piProfiles/${uid}/projects`;
  const CHUNK_SIZE = 400;
  try {
    // Delete existing projects first
    for (let i = 0; i < existingProjects.length; i += CHUNK_SIZE) {
      const chunk = existingProjects.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const proj of chunk) {
        batch.delete(doc(db, 'piProfiles', uid, 'projects', makeSafeDocId(proj.id)));
      }
      await batch.commit();
    }
    // Create incoming projects
    if (incomingProjects.length > 0) {
      await batchCreatePIProjects(uid, incomingProjects);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function batchMergePIProjects(
  uid: string,
  existingProjects: IRBProject[],
  incomingProjects: IRBProject[]
): Promise<void> {
  const path = `piProfiles/${uid}/projects`;
  const existingByCode = new Map(
    existingProjects.map((p) => [p.protocolCode.toLowerCase(), p])
  );
  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < incomingProjects.length; i += CHUNK_SIZE) {
      const chunk = incomingProjects.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const match = existingByCode.get(item.protocolCode.toLowerCase());
        if (match) {
          batch.update(
            doc(db, 'piProfiles', uid, 'projects', makeSafeDocId(match.id)),
            serializeProjectPayload(uid, item, false)
          );
        } else {
          const docId = makeSafeDocId(item.id);
          batch.set(
            doc(db, 'piProfiles', uid, 'projects', docId),
            serializeProjectPayload(uid, item, true)
          );
        }
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
