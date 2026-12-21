import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  Info,
  Loader2,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { IRBProject } from '../types/irb';
import {
  MAX_CSV_FILE_BYTES,
  parseProjectsFromCsv,
  triggerCsvDownload,
  triggerEmptyCsvTemplateDownload,
} from '../utils/csvBackup';
import { useLanguage } from '../i18n/LanguageContext';

interface SyncBackupModalProps {
  isOpen: boolean;
  projects: IRBProject[];
  onMergeProjects: (incoming: IRBProject[]) => Promise<{ ok: boolean; error?: string }>;
  onLoadSampleData: () => Promise<{ ok: boolean; error?: string }>;
  onNotify: (tone: 'success' | 'error' | 'info', title: string, description?: string) => void;
  onClose: () => void;
}

type PendingAction = null | { type: 'load-samples' };

export function SyncBackupModal({
  isOpen,
  projects,
  onMergeProjects,
  onLoadSampleData,
  onNotify,
  onClose,
}: SyncBackupModalProps) {
  const { language, t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busyCsv, setBusyCsv] = useState(false);
  const [busyWorkspace, setBusyWorkspace] = useState(false);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const [csvPreview, setCsvPreview] = useState<{
    fileName: string;
    projects: IRBProject[];
    warnings: string[];
  } | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setPendingAction(null);
      setCsvPreview(null);
      setCsvError(null);
      setWorkspaceError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busyCsv && !busyWorkspace) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, busyCsv, busyWorkspace, onClose]);

  if (!isOpen) return null;

  const handleExportCsv = () => {
    const filename = triggerCsvDownload(projects);
    onNotify('success', t.syncModal.toastCsvDownloaded, filename);
  };

  const handleCsvFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_CSV_FILE_BYTES) {
      onNotify(
        'error',
        t.syncModal.toastCsvTooLarge,
        t.syncModal.toastCsvTooLargeDesc
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseProjectsFromCsv(text);
      setCsvError(null);
      setCsvPreview({
        fileName: file.name,
        projects: result.projects,
        warnings: result.warnings,
      });
    };
    reader.onerror = () => {
      onNotify('error', t.syncModal.toastCsvReadError);
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="sync-modal-title" className="text-lg font-bold text-slate-900">
              {t.syncModal.title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t.syncModal.subtitle}</p>
          </div>
          <button
            type="button"
            disabled={busyCsv || busyWorkspace}
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* 1. CSV Export & Import Backup */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <h3 className="text-sm font-bold text-slate-900">
                {t.syncModal.csvSectionTitle}
              </h3>
            </div>
            <p className="text-xs text-slate-500">{t.syncModal.csvSectionDesc}</p>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={projects.length === 0}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                <Download className="h-4 w-4 text-slate-500" />
                {t.syncModal.exportCsv(projects.length)}
              </button>

              <button
                type="button"
                onClick={() => {
                  const filename = triggerEmptyCsvTemplateDownload();
                  onNotify(
                    'success',
                    t.syncModal.toastEmptyCsvDownloaded,
                    t.syncModal.toastEmptyCsvDownloadedDesc(filename)
                  );
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100/70 whitespace-nowrap"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                {t.syncModal.downloadEmptyCsv}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <Upload className="h-4 w-4 text-slate-500" />
                {t.syncModal.importCsv}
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
                {t.syncModal.csvRefSummary}
              </summary>
              <div className="mt-2.5 overflow-x-auto">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5 pr-3 font-semibold">
                        {t.syncModal.csvRefColHeader}
                      </th>
                      <th className="py-1.5 pr-3 font-semibold">
                        {t.syncModal.csvRefColRequired}
                      </th>
                      <th className="py-1.5 font-semibold">
                        {t.syncModal.csvRefColFormat}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-600">
                    {t.syncModal.csvColumns.map((item) => (
                      <tr key={item.column}>
                        <td className="py-1.5 pr-3 font-medium text-slate-900 tabular-nums-mono">
                          {item.column}
                        </td>
                        <td className="py-1.5 pr-3 whitespace-nowrap">
                          {item.required ? (
                            <span className="font-semibold text-red-600">
                              {t.required}
                            </span>
                          ) : (
                            <span className="text-slate-400">
                              {language === 'zh-TW' ? '選填' : 'Optional'}
                            </span>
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
                  {t.syncModal.csvParsed(
                    csvPreview.projects.length,
                    csvPreview.fileName
                  )}
                </p>
                {csvPreview.warnings.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-amber-800">
                    {csvPreview.warnings.slice(0, 4).map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                )}
                {csvError && (
                  <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <span className="break-all">{csvError}</span>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {csvPreview.projects.length > 0 && (
                    <button
                      type="button"
                      disabled={busyCsv}
                      onClick={async () => {
                        setBusyCsv(true);
                        setCsvError(null);
                        try {
                          const res = await onMergeProjects(csvPreview.projects);
                          if (res.ok) {
                            setCsvPreview(null);
                          } else if (res.error) {
                            setCsvError(res.error);
                          }
                        } finally {
                          setBusyCsv(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {busyCsv && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {t.syncModal.mergeExisting(csvPreview.projects.length)}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyCsv}
                    onClick={() => {
                      setCsvPreview(null);
                      setCsvError(null);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {t.syncModal.dismiss}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 3. Private PI Workspace Management */}
          <section className="space-y-3 border-t border-slate-100 pt-5">
            <h3 className="text-sm font-bold text-slate-900">
              {t.syncModal.workspaceSectionTitle}
            </h3>
            <p className="text-xs text-slate-500">
              {t.syncModal.workspaceSectionDesc(projects.length)}
            </p>

            {workspaceError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span className="break-all">{workspaceError}</span>
              </div>
            )}

            {projects.length > 0 ? (
              <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                <span>{t.syncModal.samplesOnlyWhenEmpty}</span>
              </div>
            ) : pendingAction?.type === 'load-samples' ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-semibold text-slate-900">
                  {t.syncModal.restoreSamplesTitle}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {t.syncModal.restoreSamplesDesc}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyWorkspace}
                    onClick={async () => {
                      setBusyWorkspace(true);
                      setWorkspaceError(null);
                      try {
                        const res = await onLoadSampleData();
                        if (res.ok) {
                          setPendingAction(null);
                        } else if (res.error) {
                          setWorkspaceError(res.error);
                        }
                      } finally {
                        setBusyWorkspace(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    {busyWorkspace && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {t.syncModal.confirmLoadExamples}
                  </button>
                  <button
                    type="button"
                    disabled={busyWorkspace}
                    onClick={() => setPendingAction(null)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {t.cancel}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceError(null);
                    setPendingAction({ type: 'load-samples' });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t.syncModal.loadSampleProtocols}
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-200 bg-slate-50/70 px-6 py-3.5">
          <button
            type="button"
            disabled={busyCsv || busyWorkspace}
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
}
