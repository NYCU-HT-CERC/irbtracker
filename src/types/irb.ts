export type IRBStatus = 'Approved / Active' | 'Under Review' | 'Preparation';

export type PIRole = 'PI' | 'Co-PI';

export type ReminderMilestone =
  | '6m'
  | '3m'
  | '2m'
  | '1_5m'
  | '1m'
  | '4w'
  | '3w'
  | '2w'
  | '1w';

export interface ReminderRecord {
  sent: boolean;
  sentAt: string | null;
  sentTo: string | null;
}

export interface IRBProject {
  id: string;
  protocolCode: string;
  title: string;
  projectCategory: string;
  status: IRBStatus;
  responsibleName: string;
  responsibleEmail: string;
  professorName: string;
  professorEmail: string;
  piRole: PIRole;
  expirationDate: string | null; // YYYY-MM-DD
  approvalDate: string | null; // YYYY-MM-DD
  notes: string;
  reminders: Record<ReminderMilestone, ReminderRecord>;
  updatedAt: string;
}

export interface CustomCategoryRecord {
  id: string;
  name: string;
  createdAt: string;
}

export type SummaryFilter =
  | 'all'
  | 'Preparation'
  | 'Under Review'
  | 'Approved / Active'
  | 'expiring60'
  | 'expiring30';

export type PIRoleFilter = 'all' | 'PI' | 'Co-PI';

export type MilestoneVisualState = 'sent' | 'due' | 'upcoming' | 'not_applicable';

export interface DriveBackupMetadata {
  fileId: string;
  fileName: string;
  modifiedTime: string;
  size?: string;
}

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

export interface PIConsentProfile {
  ownerId?: string;
  username: string;
  piName: string;
  piEmail: string;
  institution: string;
  consented: boolean;
  consentedAt: string;
  consentVersion: string;
}

export interface AdminCreatedAccountRecord {
  uid: string;
  username: string;
  authEmail: string;
  piName: string;
  piEmail: string;
  institution: string;
  createdBy: string;
  createdAt: string;
}
