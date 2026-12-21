import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Loader2,
  Lock,
  RotateCcw,
  Trash2,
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
  onReplaceProjects: (projects: IRBProject[]) => Promise<{ ok: boolean; error?: string }>;
  onMergeProjects: (incoming: IRBProject[]) => Promise<{ ok: boolean; error?: string }>;
  onRestoreSampleData: () => Promise<{ ok: boolean; error?: string }>;
  onClearAllProjects: () => Promise<{ ok: boolean; error?: string }>;
  onNotify: (tone: 'success' | 'error' | 'info', title: string, description?: string) => void;
  onClose: () => void;
}

type PendingAction =
  | null
  | { type: 'clear-local' }
  | { type: 'restore-samples' };

// SHA-256 hex digest of the administrator authorization phrase (never stored in plaintext)
const CLEAR_ALL_PHRASE_SHA256 =
  'a04417a9b8ec629a189c76df640e5d4ff6bf814c7190758a1308e717ec41be9f';

function sha256FallbackHex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
    0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const h = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + ch + k[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }

  return h.map((v) => v.toString(16).padStart(8, '0')).join('');
}

async function verifyClearAllPhrase(candidate: string): Promise<boolean> {
  const normalized = candidate.trim();
  if (!normalized) return false;
  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const digest = await window.crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(normalized)
      );
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return hex === CLEAR_ALL_PHRASE_SHA256;
    }
  } catch {
    // Fall back to pure-JS SHA-256 below
  }
  return sha256FallbackHex(normalized) === CLEAR_ALL_PHRASE_SHA256;
}

export function SyncBackupModal({
  isOpen,
  projects,
  onReplaceProjects,
  onMergeProjects,
  onRestoreSampleData,
  onClearAllProjects,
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
  const [clearPhrase, setClearPhrase] = useState('');
  const [clearPhraseError, setClearPhraseError] = useState<string | null>(null);
  const [showClearPhrase, setShowClearPhrase] = useState(false);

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
      setClearPhrase('');
      setClearPhraseError(null);
      setShowClearPhrase(false);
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
                    <>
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
                      <button
                        type="button"
                        disabled={busyCsv}
                        onClick={async () => {
                          setBusyCsv(true);
                          setCsvError(null);
                          try {
                            const count = csvPreview.projects.length;
                            const res = await onReplaceProjects(csvPreview.projects);
                            if (res.ok) {
                              setCsvPreview(null);
                              onNotify(
                                'success',
                                t.syncModal.toastCsvImported,
                                t.syncModal.toastCsvImportedDesc(count)
                              );
                            } else if (res.error) {
                              setCsvError(res.error);
                            }
                          } finally {
                            setBusyCsv(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                      >
                        {busyCsv && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {t.syncModal.replaceAll}
                      </button>
                    </>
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

            {pendingAction?.type === 'clear-local' ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (busyWorkspace) return;
                  setClearPhraseError(null);
                  setWorkspaceError(null);
                  const authorized = await verifyClearAllPhrase(clearPhrase);
                  if (!authorized) {
                    setClearPhraseError(t.syncModal.clearAllPhraseError);
                    return;
                  }
                  setBusyWorkspace(true);
                  try {
                    const res = await onClearAllProjects();
                    if (res.ok) {
                      setPendingAction(null);
                      setClearPhrase('');
                      setShowClearPhrase(false);
                    } else if (res.error) {
                      setWorkspaceError(res.error);
                    }
                  } finally {
                    setBusyWorkspace(false);
                  }
                }}
                className="rounded-lg border border-red-200 bg-red-50 p-3.5"
              >
                <div className="flex items-start gap-2">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-red-900">
                      {t.syncModal.clearAllConfirmTitle(projects.length)}
                    </p>
                    <p className="mt-1 text-xs text-red-800/90">
                      {t.syncModal.clearAllConfirmDesc}
                    </p>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5">
                  <label
                    htmlFor="clear-all-auth-phrase"
                    className="block text-xs font-semibold text-red-950"
                  >
                    {t.syncModal.clearAllPhraseLabel}
                  </label>
                  <p className="text-[11px] leading-relaxed text-red-800/90">
                    {t.syncModal.clearAllPhraseHint}
                  </p>
                  <div className="relative">
                    <input
                      id="clear-all-auth-phrase"
                      type={showClearPhrase ? 'text' : 'password'}
                      value={clearPhrase}
                      onChange={(e) => {
                        setClearPhrase(e.target.value);
                        if (clearPhraseError) setClearPhraseError(null);
                      }}
                      placeholder={t.syncModal.clearAllPhrasePlaceholder}
                      autoComplete="off"
                      spellCheck={false}
                      autoFocus
                      disabled={busyWorkspace}
                      className="w-full rounded-lg border border-red-300 bg-white py-2 pr-9 pl-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowClearPhrase((prev) => !prev)}
                      aria-label={
                        showClearPhrase
                          ? t.portal.hidePasswordAria
                          : t.portal.showPasswordAria
                      }
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showClearPhrase ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  {clearPhraseError && (
                    <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-red-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{clearPhraseError}</span>
                    </p>
                  )}
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={busyWorkspace || !clearPhrase.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busyWorkspace && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {t.syncModal.confirmClearAll}
                  </button>
                  <button
                    type="button"
                    disabled={busyWorkspace}
                    onClick={() => {
                      setPendingAction(null);
                      setClearPhrase('');
                      setClearPhraseError(null);
                      setShowClearPhrase(false);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {t.cancel}
                  </button>
                </div>
              </form>
            ) : pendingAction?.type === 'restore-samples' ? (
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
                        const res = await onRestoreSampleData();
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
                    setPendingAction({ type: 'restore-samples' });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t.syncModal.loadSampleProtocols}
                </button>
                <button
                  type="button"
                  disabled={projects.length === 0}
                  onClick={() => {
                    setWorkspaceError(null);
                    setClearPhrase('');
                    setClearPhraseError(null);
                    setShowClearPhrase(false);
                    setPendingAction({ type: 'clear-local' });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t.syncModal.clearAllData}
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
