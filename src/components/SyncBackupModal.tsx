import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  Download,
  FileSpreadsheet,
  HardDrive,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DriveBackupMetadata, IRBProject, PIConsentProfile } from '../types/irb';
import {
  DRIVE_BACKUP_FILENAME,
  findDriveBackupFile,
  loadProjectsFromDrive,
  saveProjectsToDrive,
} from '../services/googleWorkspace';
import {
  CSV_COLUMN_REFERENCE,
  MAX_CSV_FILE_BYTES,
  parseProjectsFromCsv,
  triggerCsvDownload,
  triggerEmptyCsvTemplateDownload,
} from '../utils/csvBackup';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SyncBackupModalProps {
  isOpen: boolean;
  projects: IRBProject[];
  piProfile: PIConsentProfile | null;
  isGoogleConnected: boolean;
  googleUserName: string | null;
  googleEmail: string | null;
  isSigningIn: boolean;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onReplaceProjects: (projects: IRBProject[]) => void;
  onRestorePIProfile?: (profile: PIConsentProfile) => void;
  onMergeProjects: (incoming: IRBProject[]) => void;
  onRestoreSampleData: () => void;
  onClearAllProjects: () => void;
  onNotify: (tone: 'success' | 'error' | 'info', title: string, description?: string) => void;
  onClose: () => void;
}

type PendingAction =
  | null
  | { type: 'save-drive' }
  | { type: 'load-drive' }
  | { type: 'clear-local' }
  | { type: 'restore-samples' };

export function SyncBackupModal({
  isOpen,
  projects,
  piProfile,
  isGoogleConnected,
  googleUserName,
  googleEmail,
  isSigningIn,
  onGoogleSignIn,
  onGoogleSignOut,
  onReplaceProjects,
  onRestorePIProfile,
  onMergeProjects,
  onRestoreSampleData,
  onClearAllProjects,
  onNotify,
  onClose,
}: SyncBackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [driveMeta, setDriveMeta] = useState<DriveBackupMetadata | null>(null);
  const [checkingDrive, setCheckingDrive] = useState(false);
  const [busyDrive, setBusyDrive] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const [csvPreview, setCsvPreview] = useState<{
    fileName: string;
    projects: IRBProject[];
    warnings: string[];
  } | null>(null);

  const refreshDriveStatus = async () => {
    if (!isGoogleConnected) return;
    setCheckingDrive(true);
    setDriveError(null);
    try {
      const meta = await findDriveBackupFile();
      setDriveMeta(meta);
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'Unable to check Google Drive backup.'
      );
    } finally {
      setCheckingDrive(false);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setPendingAction(null);
      setCsvPreview(null);
      setDriveError(null);
      return;
    }
    if (isGoogleConnected) {
      void refreshDriveStatus();
    } else {
      setDriveMeta(null);
    }
  }, [isOpen, isGoogleConnected]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busyDrive) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, busyDrive, onClose]);

  if (!isOpen) return null;

  const executeSaveToDrive = async () => {
    setBusyDrive(true);
    setDriveError(null);
    try {
      const saved = await saveProjectsToDrive(
        projects,
        driveMeta?.fileId,
        piProfile
      );
      setDriveMeta(saved);
      setPendingAction(null);
      onNotify(
        'success',
        'Saved to Google Drive',
        `${projects.length} IRB project(s) backed up to ${saved.fileName}.`
      );
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'Failed to save projects to Google Drive.'
      );
    } finally {
      setBusyDrive(false);
    }
  };

  const executeLoadFromDrive = async () => {
    if (!driveMeta) return;
    setBusyDrive(true);
    setDriveError(null);
    try {
      const loaded = await loadProjectsFromDrive(driveMeta.fileId);
      onReplaceProjects(loaded.projects);
      if (loaded.piProfile && onRestorePIProfile) {
        onRestorePIProfile(loaded.piProfile);
      }
      setPendingAction(null);
      onNotify(
        'success',
        'Loaded from Google Drive',
        `Restored ${loaded.projects.length} IRB project(s) from ${driveMeta.fileName}.`
      );
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'Failed to load backup from Google Drive.'
      );
    } finally {
      setBusyDrive(false);
    }
  };

  const handleExportCsv = () => {
    const filename = triggerCsvDownload(projects);
    onNotify('success', 'CSV backup downloaded', filename);
  };

  const handleCsvFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_CSV_FILE_BYTES) {
      onNotify(
        'error',
        'CSV file is too large',
        'Please select a CSV file smaller than 5 MB.'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseProjectsFromCsv(text);
      setCsvPreview({
        fileName: file.name,
        projects: result.projects,
        warnings: result.warnings,
      });
    };
    reader.onerror = () => {
      onNotify('error', 'Could not read CSV file');
    };
    reader.readAsText(file);
  };

  const formatDriveTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-modal-title"
      onClick={() => !busyDrive && onClose()}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="sync-modal-title" className="text-lg font-bold text-slate-900">
              Google Drive Sync, Gmail &amp; CSV Backup
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Your IRB protocols sync privately to your PI account. Connect Google for
              Gmail reminders and Drive backups, or export/import CSV anytime.
            </p>
          </div>
          <button
            type="button"
            disabled={busyDrive}
            onClick={onClose}
            aria-label="Close sync dialog"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* 1. Google Workspace (Gmail + Drive) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                <h3 className="text-sm font-bold text-slate-900">
                  Google Workspace (Gmail &amp; Google Drive)
                </h3>
              </div>
              {isGoogleConnected && (
                <button
                  type="button"
                  onClick={onGoogleSignOut}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-red-600"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              )}
            </div>

            {!isGoogleConnected ? (
              <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-xs leading-relaxed text-slate-600">
                  <p className="font-semibold text-slate-900">
                    Sign in to enable Gmail reminders &amp; Google Drive storage
                  </p>
                  <p className="mt-0.5">
                    Works offline in browser local storage without signing in. Connect your
                    Google account to send reminder emails directly and store a backup file
                    in Google Drive.
                  </p>
                </div>
                <GoogleSignInButton
                  onClick={onGoogleSignIn}
                  disabled={isSigningIn}
                  label={isSigningIn ? 'Signing in...' : 'Sign in with Google'}
                  className="shrink-0"
                />
              </div>
            ) : (
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-700">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>
                      Connected as{' '}
                      <strong className="text-slate-900">
                        {googleUserName || googleEmail}
                      </strong>
                      {googleUserName && googleEmail ? ` (${googleEmail})` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={checkingDrive || busyDrive}
                    onClick={() => void refreshDriveStatus()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${checkingDrive ? 'animate-spin' : ''}`}
                    />
                    Refresh
                  </button>
                </div>

                {driveError && (
                  <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{driveError}</span>
                  </div>
                )}

                <div className="text-xs text-slate-600">
                  {checkingDrive ? (
                    <span>Checking Google Drive for {DRIVE_BACKUP_FILENAME}...</span>
                  ) : driveMeta ? (
                    <span>
                      Drive backup found:{' '}
                      <strong className="text-slate-800 tabular-nums-mono">
                        {driveMeta.fileName}
                      </strong>{' '}
                      · Last updated {formatDriveTime(driveMeta.modifiedTime)}
                    </span>
                  ) : (
                    <span>
                      No backup file (<span className="tabular-nums-mono">{DRIVE_BACKUP_FILENAME}</span>) in Google Drive yet.
                    </span>
                  )}
                </div>

                {/* Inline explicit confirmation dialogs for Drive mutations */}
                {pendingAction?.type === 'save-drive' ? (
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-3.5">
                    <p className="text-xs font-semibold text-indigo-950">
                      {driveMeta
                        ? `Overwrite "${driveMeta.fileName}" in Google Drive?`
                        : `Create "${DRIVE_BACKUP_FILENAME}" in Google Drive?`}
                    </p>
                    <p className="mt-1 text-xs text-indigo-900/80">
                      This will upload all {projects.length} local IRB project(s) to your
                      Google Drive backup file.
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyDrive}
                        onClick={() => void executeSaveToDrive()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                      >
                        {busyDrive && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Confirm Save to Drive
                      </button>
                      <button
                        type="button"
                        disabled={busyDrive}
                        onClick={() => setPendingAction(null)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : pendingAction?.type === 'load-drive' && driveMeta ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3.5">
                    <p className="text-xs font-semibold text-amber-950">
                      Replace local browser records with Google Drive backup?
                    </p>
                    <p className="mt-1 text-xs text-amber-900/90">
                      Loading {driveMeta.fileName} (saved{' '}
                      {formatDriveTime(driveMeta.modifiedTime)}) will replace your current{' '}
                      {projects.length} local project(s).
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyDrive}
                        onClick={() => void executeLoadFromDrive()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                      >
                        {busyDrive && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Confirm Load from Drive
                      </button>
                      <button
                        type="button"
                        disabled={busyDrive}
                        onClick={() => setPendingAction(null)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={busyDrive}
                      onClick={() => setPendingAction({ type: 'save-drive' })}
                      className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap"
                    >
                      <CloudUpload className="h-4 w-4" />
                      Save to Google Drive
                    </button>
                    <button
                      type="button"
                      disabled={!driveMeta || busyDrive}
                      onClick={() => setPendingAction({ type: 'load-drive' })}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                    >
                      <CloudDownload className="h-4 w-4" />
                      Load from Google Drive
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 2. CSV Export & Import Backup */}
          <section className="space-y-3 border-t border-slate-100 pt-5">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <h3 className="text-sm font-bold text-slate-900">
                CSV Export &amp; Import Backup
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Download all protocols, PI roles, expiration dates, and 6/3/1-month reminder
              statuses as a spreadsheet-ready CSV file, or import a CSV backup.
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={projects.length === 0}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                <Download className="h-4 w-4 text-slate-500" />
                Export CSV ({projects.length})
              </button>

              <button
                type="button"
                onClick={() => {
                  const filename = triggerEmptyCsvTemplateDownload();
                  onNotify(
                    'success',
                    'Empty CSV template downloaded',
                    `${filename} — ready to fill in Excel or Google Sheets.`
                  );
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100/70 whitespace-nowrap"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                Download Empty CSV Template
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <Upload className="h-4 w-4 text-slate-500" />
                Import CSV File
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileSelected}
                className="hidden"
              />
            </div>

            <details className="rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5">
              <summary className="cursor-pointer text-xs font-semibold text-slate-700 select-none">
                CSV Column Reference (15 columns for empty database template)
              </summary>
              <div className="mt-2.5 overflow-x-auto">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5 pr-3 font-semibold">Column Header</th>
                      <th className="py-1.5 pr-3 font-semibold">Required</th>
                      <th className="py-1.5 font-semibold">Expected Format / Values</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-600">
                    {CSV_COLUMN_REFERENCE.map((item) => (
                      <tr key={item.column}>
                        <td className="py-1.5 pr-3 font-medium text-slate-900 tabular-nums-mono">
                          {item.column}
                        </td>
                        <td className="py-1.5 pr-3 whitespace-nowrap">
                          {item.required ? (
                            <span className="font-semibold text-red-600">Required</span>
                          ) : (
                            <span className="text-slate-400">Optional</span>
                          )}
                        </td>
                        <td className="py-1.5">{item.format}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            {csvPreview && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-900">
                  Parsed {csvPreview.projects.length} project(s) from {csvPreview.fileName}
                </p>
                {csvPreview.warnings.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-amber-800">
                    {csvPreview.warnings.slice(0, 4).map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {csvPreview.projects.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onMergeProjects(csvPreview.projects);
                          setCsvPreview(null);
                        }}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Merge into Existing ({csvPreview.projects.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onReplaceProjects(csvPreview.projects);
                          setCsvPreview(null);
                          onNotify(
                            'success',
                            'CSV imported',
                            `Replaced portfolio with ${csvPreview.projects.length} project(s).`
                          );
                        }}
                        className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        Replace All Local Projects
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setCsvPreview(null)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 3. Private PI Workspace Management */}
          <section className="space-y-3 border-t border-slate-100 pt-5">
            <h3 className="text-sm font-bold text-slate-900">
              Private PI Workspace Data
            </h3>
            <p className="text-xs text-slate-500">
              Currently storing{' '}
              <strong className="text-slate-700 tabular-nums-mono">
                {projects.length}
              </strong>{' '}
              isolated IRB protocol(s) under your PI account. Other PIs cannot view these
              records.
            </p>

            {pendingAction?.type === 'clear-local' ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3.5">
                <p className="text-xs font-semibold text-red-900">
                  Clear all {projects.length} IRB project(s) from your workspace?
                </p>
                <p className="mt-1 text-xs text-red-800/90">
                  Consider exporting a CSV or saving to Google Drive first.
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllProjects();
                      setPendingAction(null);
                    }}
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Confirm Clear All
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAction(null)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : pendingAction?.type === 'restore-samples' ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-semibold text-slate-900">
                  Load default example IRB projects?
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  This replaces the current local list with 6 example protocols spanning
                  Approved, Under Review, and Preparation stages.
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreSampleData();
                      setPendingAction(null);
                    }}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Confirm Load Examples
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAction(null)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPendingAction({ type: 'restore-samples' })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Load Sample Protocols
                </button>
                <button
                  type="button"
                  disabled={projects.length === 0}
                  onClick={() => setPendingAction({ type: 'clear-local' })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear Local Data
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-200 bg-slate-50/70 px-6 py-3.5">
          <button
            type="button"
            disabled={busyDrive}
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
