import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  MessageCircle,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { IRBProject, ReminderMilestone } from '../types/irb';
import {
  buildDefaultReminderEmail,
  formatDisplayDate,
  formatShortTimestamp,
  parseAndValidateEmailList,
} from '../utils/irbHelpers';
import { useLanguage } from '../i18n/LanguageContext';

interface ReminderEmailModalProps {
  isOpen: boolean;
  project: IRBProject | null;
  milestone: ReminderMilestone | null;
  defaultCcEmail?: string | null;
  onClose: () => void;
  onMarkSent: (projectId: string, milestone: ReminderMilestone, sentTo: string) => void;
  onResetSent: (projectId: string, milestone: ReminderMilestone) => void;
  onNotify: (tone: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function ReminderEmailModal({
  isOpen,
  project,
  milestone,
  defaultCcEmail,
  onClose,
  onMarkSent,
  onResetSent,
  onNotify,
}: ReminderEmailModalProps) {
  const { language, t } = useLanguage();

  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [draftOpenedVia, setDraftOpenedVia] = useState<'gmail' | 'mailapp' | 'line' | null>(null);

  useEffect(() => {
    if (!isOpen || !project || !milestone) return;
    const draft = buildDefaultReminderEmail(project, milestone, language);
    const toEmail = (project.responsibleEmail || '').trim();
    setTo(toEmail);

    const ccCandidates = [project.professorEmail, defaultCcEmail]
      .map((item) => (item || '').trim())
      .filter(Boolean);
    const seen = new Set<string>(toEmail ? [toEmail.toLowerCase()] : []);
    const uniqueCc: string[] = [];
    for (const email of ccCandidates) {
      const lower = email.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        uniqueCc.push(email);
      }
    }
    setCc(uniqueCc.join(', '));
    setSubject(draft.subject);
    setBody(draft.body);
    setError(null);
    setCopied(false);
    setDraftOpenedVia(null);
  }, [isOpen, project, milestone, defaultCcEmail, language]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !project || !milestone) return null;

  const record = project.reminders[milestone];
  const milestoneLabel = t.milestoneFullLabels[milestone];

  const validateFields = (): boolean => {
    setError(null);
    const trimmedTo = to.trim();
    if (!trimmedTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedTo)) {
      setError(t.reminderModal.errValidRecipient);
      return false;
    }
    if (cc.trim()) {
      try {
        parseAndValidateEmailList(cc);
      } catch (ccErr) {
        setError(
          ccErr instanceof Error ? ccErr.message : t.reminderModal.errValidCc
        );
        return false;
      }
    }
    if (!subject.trim()) {
      setError(t.reminderModal.errSubjectRequired);
      return false;
    }
    if (!body.trim()) {
      setError(t.reminderModal.errBodyRequired);
      return false;
    }
    return true;
  };

  const buildGmailComposeUrl = () => {
    const safeTo = to.trim().replace(/[\r\n]/g, '');
    const safeCc = cc.trim().replace(/[\r\n]/g, '');
    const safeSubject = subject.trim().replace(/[\r\n]+/g, ' ');
    const params = new URLSearchParams({
      view: 'cm',
      fs: '1',
      to: safeTo,
      su: safeSubject,
      body,
    });
    if (safeCc) {
      params.set('cc', safeCc);
    }
    return `https://mail.google.com/mail/?${params.toString()}`;
  };

  const buildMailtoHref = () => {
    const safeTo = to.trim().replace(/[\r\n]/g, '');
    const params: string[] = [];
    const safeCc = cc.trim().replace(/[\r\n]/g, '');
    if (safeCc) {
      params.push(`cc=${encodeURIComponent(safeCc)}`);
    }
    const safeSubject = subject.trim().replace(/[\r\n]+/g, ' ');
    if (safeSubject) {
      params.push(`subject=${encodeURIComponent(safeSubject)}`);
    }
    if (body.trim()) {
      params.push(`body=${encodeURIComponent(body)}`);
    }
    const query = params.length > 0 ? `?${params.join('&')}` : '';
    return `mailto:${encodeURIComponent(safeTo)}${query}`;
  };

  const validateLineMessage = (): boolean => {
    setError(null);
    if (!subject.trim()) {
      setError(t.reminderModal.errSubjectRequired);
      return false;
    }
    if (!body.trim()) {
      setError(t.reminderModal.errBodyRequired);
      return false;
    }
    return true;
  };

  const buildLineMessageText = () => {
    const cleanSubject = subject.trim().replace(/[\r\n]+/g, ' ');
    const cleanBody = body.trim();
    return cleanSubject ? `${cleanSubject}\n\n${cleanBody}` : cleanBody;
  };

  const buildLineShareUrl = () => {
    const text = buildLineMessageText();
    const isMobile =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    if (isMobile) {
      return `https://line.me/R/share?text=${encodeURIComponent(text)}`;
    }

    // On Windows/macOS desktop browsers, line.me/R/share redirects to line.me homepage.
    // Use LINE's official cross-platform Web Share endpoint with a valid URL + text.
    const appUrl =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://line.me';
    const params = new URLSearchParams({
      url: appUrl,
      text,
    });
    return `https://social-plugins.line.me/lineit/share?${params.toString()}`;
  };

  const handleOpenGmailClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!validateFields()) {
      e.preventDefault();
      return;
    }
    setDraftOpenedVia('gmail');
    onNotify(
      'info',
      t.reminderModal.toastGmailOpenedTitle,
      t.reminderModal.toastGmailOpenedDesc
    );
  };

  const handleOpenMailAppClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!validateFields()) {
      e.preventDefault();
      return;
    }
    setDraftOpenedVia('mailapp');
    onNotify(
      'info',
      t.reminderModal.toastMailAppOpenedTitle,
      t.reminderModal.toastMailAppOpenedDesc
    );
  };

  const handleShareLineClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!validateLineMessage()) {
      e.preventDefault();
      return;
    }
    const text = buildLineMessageText();
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).catch(() => undefined);
    }
    setDraftOpenedVia('line');
    onNotify(
      'info',
      t.reminderModal.toastLineOpenedTitle,
      t.reminderModal.toastLineOpenedDesc
    );
  };

  const handleCopyDraft = async () => {
    const fullText = `To: ${to}\n${cc ? `Cc: ${cc}\n` : ''}Subject: ${subject}\n\n${body}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      onNotify('info', t.reminderModal.toastCopied);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(t.reminderModal.errClipboardFailed);
    }
  };

  const handleMarkSent = () => {
    if (draftOpenedVia === 'line') {
      if (!validateLineMessage()) return;
      onMarkSent(
        project.id,
        milestone,
        to.trim() || project.responsibleEmail || 'LINE'
      );
    } else {
      if (!validateFields()) return;
      onMarkSent(project.id, milestone, to.trim() || project.responsibleEmail);
    }
    onNotify(
      'success',
      t.reminderModal.toastMarkedSentTitle(milestoneLabel),
      t.reminderModal.toastMarkedSentDesc(project.title)
    );
    onClose();
  };

  const handleReset = () => {
    onResetSent(project.id, milestone);
    onNotify('info', t.reminderModal.toastResetTitle(milestoneLabel));
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              <h2
                id="reminder-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {record.sent
                  ? t.reminderModal.titleSent(milestoneLabel)
                  : t.reminderModal.titleSend(milestoneLabel)}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {project.title} ·{' '}
              <span className="tabular-nums-mono">{project.protocolCode}</span> ·{' '}
              {t.reminderModal.metaRole} {t.roleShortLabels[project.piRole]} ·{' '}
              {t.reminderModal.metaExpires}{' '}
              {formatDisplayDate(project.expirationDate, language)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            {record.sent && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3">
                <div className="flex items-center gap-2.5 text-sm text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    {t.reminderModal.alreadySentPrefix}{' '}
                    <strong>{t.reminderModal.sentStatusBold}</strong>
                    {record.sentAt
                      ? ` ${t.reminderModal.onDate(
                          formatShortTimestamp(record.sentAt, language)
                        )}`
                      : ''}
                    {record.sentTo
                      ? ` ${t.reminderModal.toRecipient(record.sentTo)}`
                      : ''}
                    {t.reminderModal.alreadySentSuffix}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t.reminderModal.markAsUnsent}
                </button>
              </div>
            )}

            {draftOpenedVia && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-950">
                <span>
                  {t.reminderModal.draftOpenedPrefix}{' '}
                  <strong>
                    {draftOpenedVia === 'gmail'
                      ? t.reminderModal.gmailName
                      : draftOpenedVia === 'line'
                      ? t.reminderModal.lineName
                      : t.reminderModal.mailAppName}
                  </strong>
                  {t.reminderModal.draftOpenedSuffix}
                </span>
                <button
                  type="button"
                  onClick={handleMarkSent}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t.reminderModal.markAsSent}
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reminder-to"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.reminderModal.toLabel} <span className="text-red-500">*</span>
                </label>
                <input
                  id="reminder-to"
                  type="email"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  placeholder="assistant@university.edu"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="reminder-cc"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.reminderModal.ccLabel}{' '}
                  <span className="font-normal text-slate-400">
                    {t.reminderModal.ccHint}
                  </span>
                </label>
                <input
                  id="reminder-cc"
                  type="text"
                  value={cc}
                  onChange={(e) => setCc(e.target.value)}
                  placeholder={t.portal.piEmailPlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reminder-subject"
                className="block text-xs font-semibold text-slate-700"
              >
                {t.reminderModal.subjectLabel} <span className="text-red-500">*</span>
              </label>
              <input
                id="reminder-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                required
              />
            </div>

            <div>
              <label
                htmlFor="reminder-body"
                className="block text-xs font-semibold text-slate-700"
              >
                {t.reminderModal.bodyLabel} <span className="text-red-500">*</span>
              </label>
              <textarea
                id="reminder-body"
                rows={9}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                required
              />
            </div>
          </div>

          {/* Footer — Zero Extra Sign-In Required */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildMailtoHref()}
                onClick={handleOpenMailAppClick}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                {t.reminderModal.openInMailApp}
              </a>
              <button
                type="button"
                onClick={handleCopyDraft}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    {t.reminderModal.copied}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    {t.reminderModal.copyEmail}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleMarkSent}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 whitespace-nowrap"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                {record.sent
                  ? t.reminderModal.updateSentTime
                  : t.reminderModal.markAsSent}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                {t.close}
              </button>
              <a
                href={buildLineShareUrl()}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleShareLineClick}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#06C755] px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#05B34C] whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4" />
                {t.reminderModal.shareToLine}
              </a>
              <a
                href={buildGmailComposeUrl()}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleOpenGmailClick}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap"
              >
                <Send className="h-4 w-4" />
                {t.reminderModal.openInGmail}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
