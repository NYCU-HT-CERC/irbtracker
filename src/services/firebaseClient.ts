import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  inMemoryPersistence,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AdminCreatedAccountRecord,
  CustomCategoryRecord,
  CustomStatusRecord,
  IRBProject,
  PIConsentProfile,
  ReminderMilestone,
  ReminderRecord,
} from '../types/irb';
import {
  CURRENT_CONSENT_VERSION,
  parseFlexibleIsoDate,
  sanitizeIRBProject,
  sanitizePIProfile,
} from '../utils/irbHelpers';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
];

export const SYNTHETIC_USERNAME_DOMAIN = 'users.irb-tracker.local';
export const BOOTSTRAP_ADMIN_EMAIL = 'chen.winkhaing@gmail.com';
const SECONDARY_PROVISIONER_APP_NAME = 'admin-user-provisioner';
const SAFE_DOC_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const USERNAME_PATTERN = /^[a-z0-9._-]{3,40}$/;
const BASIC_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const firebaseApp = initializeApp(firebaseConfig);
export const piAuth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

function getSecondaryProvisioningApp(): FirebaseApp {
  const existing = getApps().find((a) => a.name === SECONDARY_PROVISIONER_APP_NAME);
  if (existing) return existing;
  return initializeApp(firebaseConfig, SECONDARY_PROVISIONER_APP_NAME);
}

export function isSyntheticAuthEmail(email: string | null | undefined): boolean {
  return Boolean(
    email && email.trim().toLowerCase().endsWith(`@${SYNTHETIC_USERNAME_DOMAIN}`)
  );
}

export function formatDisplayIdentifier(
  authEmail: string | null | undefined,
  uid?: string
): string {
  const trimmed = (authEmail ?? '').trim();
  if (isSyntheticAuthEmail(trimmed)) {
    return trimmed.slice(0, trimmed.indexOf('@'));
  }
  return trimmed || extractDisplayUsername(authEmail, uid);
}

export function resolveAuthEmailFromIdentifier(rawIdentifier: string): {
  authEmail: string;
  displayUsername: string;
  isRealEmail: boolean;
} {
  const cleaned = rawIdentifier.trim().toLowerCase();
  if (!cleaned) {
    throw new Error('Please enter a username or email address.');
  }
  if (cleaned.includes('@')) {
    if (!BASIC_EMAIL_PATTERN.test(cleaned) || cleaned.length > 254) {
      throw new Error('Please enter a valid email address.');
    }
    return {
      authEmail: cleaned,
      displayUsername: cleaned.slice(0, 80),
      isRealEmail: !isSyntheticAuthEmail(cleaned),
    };
  }
  if (!USERNAME_PATTERN.test(cleaned)) {
    throw new Error(
      'Username must be 3–40 characters using letters, numbers, dots (.), underscores (_), or hyphens (-).'
    );
  }
  return {
    authEmail: `${cleaned}@${SYNTHETIC_USERNAME_DOMAIN}`,
    displayUsername: cleaned,
    isRealEmail: false,
  };
}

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
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error);
  const formattedError =
    code && !rawMessage.includes(code) ? `${code}: ${rawMessage}` : rawMessage;

  const errInfo: FirestoreErrorInfo = {
    error: formattedError,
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
  const trimmed = (authEmail ?? '').trim().toLowerCase();
  const base = isSyntheticAuthEmail(trimmed)
    ? trimmed.slice(0, trimmed.indexOf('@'))
    : trimmed;
  const raw = base.replace(/[^a-z0-9._@-]/g, '');
  if (raw.length >= 3) {
    return raw.slice(0, 80);
  }
  const suffix = (uid ?? 'user').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'user';
  return `pi-${suffix}`;
}

export function mapAuthError(err: unknown): { message: string; code?: string } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'Google sign-in was cancelled before completing.',
      };
    case 'auth/popup-blocked':
      return {
        code,
        message: 'Pop-up was blocked by your browser. Please allow pop-ups and try again.',
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        message: 'Incorrect username/email or password. Please check and try again.',
      };
    case 'auth/email-already-in-use':
      return {
        code,
        message: 'That username or email is already registered. Please sign in or choose another.',
      };
    case 'auth/weak-password':
      return {
        code,
        message: 'Password is too weak. Please use at least 8 characters.',
      };
    case 'auth/invalid-email':
      return {
        code,
        message: 'Please enter a valid username (letters, numbers, . _ -) or email address.',
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          'Username/Password sign-in is not enabled yet in Firebase Console. Enable Email/Password under Authentication → Sign-in method.',
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: 'Too many sign-in attempts. Please wait a moment and try again.',
      };
    default:
      return {
        code,
        message:
          err instanceof Error
            ? err.message
            : 'Sign-in could not be completed. Please try again.',
      };
  }
}

// --- PI Authentication (Google Sign-In + Username/Password) ---
export function subscribePIAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(piAuth, (user) => {
    if (!user) {
      clearWorkspaceAccessToken();
    }
    callback(user);
  });
}

export async function loginPIWithGoogleAccount(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const credentialResult = await signInWithPopup(piAuth, provider);
  return credentialResult.user;
}

export async function loginPIWithPassword(
  identifier: string,
  password: string
): Promise<User> {
  const { authEmail } = resolveAuthEmailFromIdentifier(identifier);
  if (!password) {
    throw new Error('Please enter your password.');
  }
  const credentialResult = await signInWithEmailAndPassword(
    piAuth,
    authEmail,
    password
  );
  return credentialResult.user;
}

export async function registerPIWithPassword(
  identifier: string,
  password: string
): Promise<User> {
  const { authEmail } = resolveAuthEmailFromIdentifier(identifier);
  if (password.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }
  if (password.length > 128) {
    throw new Error('Password must be 128 characters or fewer.');
  }
  const credentialResult = await createUserWithEmailAndPassword(
    piAuth,
    authEmail,
    password
  );
  return credentialResult.user;
}

export async function requestPIPasswordReset(identifier: string): Promise<void> {
  const { authEmail, isRealEmail } = resolveAuthEmailFromIdentifier(identifier);
  if (!isRealEmail) {
    throw new Error(
      'Username-only accounts do not have an automatic reset email. Please ask your administrator to reset your password.'
    );
  }
  await sendPasswordResetEmail(piAuth, authEmail);
}

/**
 * Optional Google Drive backup authorization (only invoked if the PI explicitly connects Google Drive backup).
 */
export async function refreshWorkspaceAccessToken(): Promise<{
  user: User;
  accessToken: string;
}> {
  const currentEmail =
    piAuth.currentUser?.email && !isSyntheticAuthEmail(piAuth.currentUser.email)
      ? piAuth.currentUser.email
      : null;
  const provider = new GoogleAuthProvider();
  WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));
  if (currentEmail) {
    provider.setCustomParameters({ login_hint: currentEmail });
  } else {
    provider.setCustomParameters({ prompt: 'select_account' });
  }
  const credentialResult = await signInWithPopup(piAuth, provider);
  const oauthCredential = GoogleAuthProvider.credentialFromResult(credentialResult);
  if (!oauthCredential?.accessToken) {
    throw new Error('Could not authorize Google Drive backup. Please try again.');
  }
  cachedWorkspaceAccessToken = oauthCredential.accessToken;
  notifyWorkspaceTokenChange();
  return { user: credentialResult.user, accessToken: cachedWorkspaceAccessToken };
}

export async function logoutPIAccount(): Promise<void> {
  clearWorkspaceAccessToken();
  await signOut(piAuth);
}

// --- Admin Role Check & Isolated PI Account Provisioning ---
export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (
    user.email &&
    user.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
    user.emailVerified
  ) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function adminProvisionPIAccount(
  adminUid: string,
  input: {
    identifier: string;
    password: string;
    piName: string;
    piEmail: string;
    institution: string;
  }
): Promise<AdminCreatedAccountRecord> {
  const { authEmail, displayUsername, isRealEmail } = resolveAuthEmailFromIdentifier(
    input.identifier
  );
  const trimmedName = input.piName.trim();
  const trimmedPiEmail = input.piEmail.trim() || (isRealEmail ? authEmail : '');
  const trimmedInstitution = input.institution.trim();

  if (!trimmedName) {
    throw new Error('Please enter the Principal Investigator full name.');
  }
  if (input.password.length < 8) {
    throw new Error('Temporary password must be at least 8 characters long.');
  }
  if (input.password.length > 128) {
    throw new Error('Temporary password must be 128 characters or fewer.');
  }
  if (trimmedPiEmail && !BASIC_EMAIL_PATTERN.test(trimmedPiEmail)) {
    throw new Error('Please enter a valid contact email address.');
  }

  // Provision via an isolated in-memory secondary Firebase Auth instance so the admin stays signed in
  const secondaryApp = getSecondaryProvisioningApp();
  const secondaryAuth = getAuth(secondaryApp);
  await setPersistence(secondaryAuth, inMemoryPersistence);

  let createdUid = '';
  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      authEmail,
      input.password
    );
    createdUid = cred.user.uid;
    try {
      await updateProfile(cred.user, { displayName: trimmedName.slice(0, 160) });
    } catch {
      // Non-fatal: PI can still confirm their display name on first sign-in
    }
  } finally {
    await signOut(secondaryAuth).catch(() => undefined);
  }

  const safeAccountId = makeSafeDocId(createdUid);
  const path = `adminCreatedAccounts/${safeAccountId}`;
  const nowIso = new Date().toISOString();

  try {
    await setDoc(doc(db, 'adminCreatedAccounts', safeAccountId), {
      uid: safeAccountId,
      username: displayUsername.slice(0, 80),
      authEmail: authEmail.slice(0, 254),
      piName: trimmedName.slice(0, 160),
      piEmail: trimmedPiEmail.slice(0, 254),
      institution: trimmedInstitution.slice(0, 200),
      createdBy: adminUid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  return {
    uid: safeAccountId,
    username: displayUsername.slice(0, 80),
    authEmail: authEmail.slice(0, 254),
    piName: trimmedName.slice(0, 160),
    piEmail: trimmedPiEmail.slice(0, 254),
    institution: trimmedInstitution.slice(0, 200),
    createdBy: adminUid,
    createdAt: nowIso,
  };
}

export async function fetchAdminCreatedAccounts(
  adminUid: string
): Promise<AdminCreatedAccountRecord[]> {
  const path = 'adminCreatedAccounts';
  try {
    const q = query(
      collection(db, 'adminCreatedAccounts'),
      where('createdBy', '==', adminUid),
      limit(200)
    );
    const snapshot = await getDocs(q);
    const items: AdminCreatedAccountRecord[] = snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      const createdAt =
        data.createdAt instanceof Timestamp
          ? data.createdAt.toDate().toISOString()
          : typeof data.createdAt === 'string'
          ? data.createdAt
          : '';
      return {
        uid: typeof data.uid === 'string' ? data.uid : docSnap.id,
        username: typeof data.username === 'string' ? data.username : '',
        authEmail: typeof data.authEmail === 'string' ? data.authEmail : '',
        piName: typeof data.piName === 'string' ? data.piName : '',
        piEmail: typeof data.piEmail === 'string' ? data.piEmail : '',
        institution: typeof data.institution === 'string' ? data.institution : '',
        createdBy: typeof data.createdBy === 'string' ? data.createdBy : adminUid,
        createdAt,
      };
    });
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteAdminCreatedAccountRecord(
  accountUid: string
): Promise<void> {
  const docId = makeSafeDocId(accountUid);
  const path = `adminCreatedAccounts/${docId}`;
  try {
    await deleteDoc(doc(db, 'adminCreatedAccounts', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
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
    '2m': cleanRec(reminders['2m']),
    '1_5m': cleanRec(reminders['1_5m']),
    '1m': cleanRec(reminders['1m']),
    '4w': cleanRec(reminders['4w']),
    '3w': cleanRec(reminders['3w']),
    '2w': cleanRec(reminders['2w']),
    '1w': cleanRec(reminders['1w']),
  };
}

function serializeProjectPayload(uid: string, project: IRBProject, isCreate: boolean) {
  const safeExp = project.expirationDate
    ? parseFlexibleIsoDate(project.expirationDate) ?? ''
    : '';
  const safeApproval = project.approvalDate
    ? parseFlexibleIsoDate(project.approvalDate) ?? ''
    : '';

  const base = {
    protocolCode: project.protocolCode.trim().slice(0, 60) || 'PRJ-0001',
    title: project.title.trim().slice(0, 500) || 'Untitled Project',
    projectCategory: (project.projectCategory ?? '').trim().slice(0, 100),
    status: (project.status ?? '').trim().slice(0, 80) || 'Preparation',
    responsibleName: project.responsibleName.trim().slice(0, 160) || 'Unassigned',
    responsibleEmail: project.responsibleEmail.trim().slice(0, 254),
    professorName: (project.professorName ?? '').trim().slice(0, 160),
    professorEmail: (project.professorEmail ?? '').trim().slice(0, 254),
    piRole: project.piRole === 'Co-PI' ? 'Co-PI' : 'PI',
    expirationDate: safeExp,
    approvalDate: safeApproval,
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
            projectCategory: data.projectCategory,
            status: data.status,
            responsibleName: data.responsibleName,
            responsibleEmail: data.responsibleEmail,
            professorName: data.professorName,
            professorEmail: data.professorEmail,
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

// Execute bulk project writes as independent single-document operations in small
// concurrent waves rather than multi-document writeBatches. This completely avoids
// Firestore's per-batch security-rule get()/exists() cap (20/batch) and surfaces
// the exact failing protocolCode and Firestore error if any single row is rejected.
const PROJECT_CONCURRENT_WRITES = 5;

async function runInWaves<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>
): Promise<void> {
  for (let i = 0; i < items.length; i += concurrency) {
    const slice = items.slice(i, i + concurrency);
    await Promise.all(slice.map((item, offset) => worker(item, i + offset)));
  }
}

export function extractReadableFirestoreError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: unknown; path?: unknown; operationType?: unknown };
    if (typeof parsed.error === 'string' && parsed.error.trim()) {
      return parsed.error.trim();
    }
  } catch {
    // Not a JSON-wrapped FirestoreErrorInfo
  }
  return raw;
}

function formatTaggedFirestoreError(tag: string, err: unknown): Error {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  const detail = err instanceof Error ? err.message : String(err);
  const msg = code && !detail.includes(code) ? `${code}: ${detail}` : detail;
  return new Error(`[${tag}] ${msg}`);
}

export async function batchCreatePIProjects(
  uid: string,
  projects: IRBProject[]
): Promise<void> {
  const usedIds = new Set<string>();
  const prepared = projects.map((proj, idx) => {
    let docId = makeSafeDocId(proj.id);
    if (usedIds.has(docId)) {
      docId = makeSafeDocId(`${docId}-${idx}-${Math.random().toString(36).slice(2, 6)}`);
    }
    usedIds.add(docId);
    return { proj, docId };
  });

  await runInWaves(prepared, PROJECT_CONCURRENT_WRITES, async ({ proj, docId }) => {
    const path = `piProfiles/${uid}/projects/${docId}`;
    try {
      await setDoc(
        doc(db, 'piProfiles', uid, 'projects', docId),
        serializeProjectPayload(uid, proj, true)
      );
    } catch (err) {
      handleFirestoreError(
        formatTaggedFirestoreError(proj.protocolCode, err),
        OperationType.CREATE,
        path
      );
    }
  });
}

export async function batchReplaceAllPIProjects(
  uid: string,
  existingProjects: IRBProject[],
  incomingProjects: IRBProject[]
): Promise<void> {
  // Collect all doc IDs currently in Firestore (falling back to client list if needed)
  // so setDoc never collides with an existing doc whose createdAt != request.time.
  const docIdsToDelete = new Set<string>(
    existingProjects.map((p) => makeSafeDocId(p.id))
  );
  try {
    const q = query(
      collection(db, 'piProfiles', uid, 'projects'),
      where('ownerId', '==', uid)
    );
    const snap = await getDocs(q);
    snap.docs.forEach((d) => docIdsToDelete.add(d.id));
  } catch (err) {
    handleFirestoreError(
      formatTaggedFirestoreError('list-before-replace', err),
      OperationType.LIST,
      `piProfiles/${uid}/projects`
    );
  }

  // Delete all existing project docs first
  await runInWaves(Array.from(docIdsToDelete), PROJECT_CONCURRENT_WRITES, async (docId) => {
    const path = `piProfiles/${uid}/projects/${docId}`;
    try {
      await deleteDoc(doc(db, 'piProfiles', uid, 'projects', docId));
    } catch (err) {
      handleFirestoreError(
        formatTaggedFirestoreError(`delete ${docId}`, err),
        OperationType.DELETE,
        path
      );
    }
  });

  // Create incoming projects as independent single-doc writes
  if (incomingProjects.length > 0) {
    await batchCreatePIProjects(uid, incomingProjects);
  }
}

export async function batchMergePIProjects(
  uid: string,
  existingProjects: IRBProject[],
  incomingProjects: IRBProject[]
): Promise<void> {
  const existingByCode = new Map<string, string>(
    existingProjects.map((p) => [p.protocolCode.trim().toLowerCase(), makeSafeDocId(p.id)])
  );
  const usedIds = new Set<string>(existingByCode.values());

  // Pre-plan operations in order so duplicate protocolCodes within the same CSV
  // update sequentially after their first write rather than racing in parallel.
  type MergeOp = {
    item: IRBProject;
    docId: string;
    mode: 'create' | 'update';
  };
  const ops: MergeOp[] = [];
  const docIdSeenInPlan = new Set<string>();
  let hasDuplicateDocId = false;

  for (let i = 0; i < incomingProjects.length; i++) {
    const item = incomingProjects[i];
    const codeKey = item.protocolCode.trim().toLowerCase();
    const matchedDocId = codeKey ? existingByCode.get(codeKey) : undefined;

    if (matchedDocId) {
      if (docIdSeenInPlan.has(matchedDocId)) hasDuplicateDocId = true;
      docIdSeenInPlan.add(matchedDocId);
      ops.push({ item, docId: matchedDocId, mode: 'update' });
    } else {
      let docId = makeSafeDocId(item.id);
      if (usedIds.has(docId)) {
        docId = makeSafeDocId(`${docId}-${i}-${Math.random().toString(36).slice(2, 6)}`);
      }
      usedIds.add(docId);
      if (codeKey) {
        existingByCode.set(codeKey, docId);
      }
      docIdSeenInPlan.add(docId);
      ops.push({ item, docId, mode: 'create' });
    }
  }

  const concurrency = hasDuplicateDocId ? 1 : PROJECT_CONCURRENT_WRITES;

  await runInWaves(ops, concurrency, async ({ item, docId, mode }) => {
    const path = `piProfiles/${uid}/projects/${docId}`;
    try {
      if (mode === 'update') {
        await updateDoc(
          doc(db, 'piProfiles', uid, 'projects', docId),
          serializeProjectPayload(uid, item, false)
        );
      } else {
        await setDoc(
          doc(db, 'piProfiles', uid, 'projects', docId),
          serializeProjectPayload(uid, item, true)
        );
      }
    } catch (err) {
      handleFirestoreError(
        formatTaggedFirestoreError(`${item.protocolCode} (${mode})`, err),
        mode === 'update' ? OperationType.UPDATE : OperationType.CREATE,
        path
      );
    }
  });
}

// --- Firestore Per-PI Custom Project Categories CRUD ---
export async function fetchPICustomCategories(
  uid: string
): Promise<CustomCategoryRecord[]> {
  const path = `piProfiles/${uid}/categories`;
  try {
    const q = query(
      collection(db, 'piProfiles', uid, 'categories'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snapshot = await getDocs(q);
    const list: CustomCategoryRecord[] = [];
    for (const docSnap of snapshot.docs) {
      const data = docSnap.data();
      const name = typeof data.name === 'string' ? data.name.trim().slice(0, 100) : '';
      if (!name) continue;
      const createdAt =
        data.createdAt instanceof Timestamp
          ? data.createdAt.toDate().toISOString()
          : typeof data.createdAt === 'string'
          ? data.createdAt
          : '';
      list.push({ id: docSnap.id, name, createdAt });
    }
    return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createPICustomCategoryDoc(
  uid: string,
  name: string
): Promise<CustomCategoryRecord> {
  const cleaned = name.trim().slice(0, 100);
  if (!cleaned) {
    throw new Error('Category name cannot be empty.');
  }
  const docId = makeSafeDocId(
    `cat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  const path = `piProfiles/${uid}/categories/${docId}`;
  const nowIso = new Date().toISOString();
  try {
    await setDoc(doc(db, 'piProfiles', uid, 'categories', docId), {
      ownerId: uid,
      name: cleaned,
      createdAt: serverTimestamp(),
    });
    return { id: docId, name: cleaned, createdAt: nowIso };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deletePICustomCategoryDoc(
  uid: string,
  categoryId: string
): Promise<void> {
  const docId = makeSafeDocId(categoryId);
  const path = `piProfiles/${uid}/categories/${docId}`;
  try {
    await deleteDoc(doc(db, 'piProfiles', uid, 'categories', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Firestore Per-PI Custom IRB Review Statuses CRUD ---
export async function fetchPICustomStatuses(
  uid: string
): Promise<CustomStatusRecord[]> {
  const path = `piProfiles/${uid}/statuses`;
  try {
    const q = query(
      collection(db, 'piProfiles', uid, 'statuses'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snapshot = await getDocs(q);
    const list: CustomStatusRecord[] = [];
    for (const docSnap of snapshot.docs) {
      const data = docSnap.data();
      const name = typeof data.name === 'string' ? data.name.trim().slice(0, 80) : '';
      if (!name) continue;
      const createdAt =
        data.createdAt instanceof Timestamp
          ? data.createdAt.toDate().toISOString()
          : typeof data.createdAt === 'string'
          ? data.createdAt
          : '';
      list.push({ id: docSnap.id, name, createdAt });
    }
    return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createPICustomStatusDoc(
  uid: string,
  name: string
): Promise<CustomStatusRecord> {
  const cleaned = name.trim().slice(0, 80);
  if (!cleaned) {
    throw new Error('Status name cannot be empty.');
  }
  const docId = makeSafeDocId(
    `sts-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  const path = `piProfiles/${uid}/statuses/${docId}`;
  const nowIso = new Date().toISOString();
  try {
    await setDoc(doc(db, 'piProfiles', uid, 'statuses', docId), {
      ownerId: uid,
      name: cleaned,
      createdAt: serverTimestamp(),
    });
    return { id: docId, name: cleaned, createdAt: nowIso };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deletePICustomStatusDoc(
  uid: string,
  statusId: string
): Promise<void> {
  const docId = makeSafeDocId(statusId);
  const path = `piProfiles/${uid}/statuses/${docId}`;
  try {
    await deleteDoc(doc(db, 'piProfiles', uid, 'statuses', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}


