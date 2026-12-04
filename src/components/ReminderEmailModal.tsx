import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { IRBProject, ReminderMilestone } from '../types/irb';
import {
  buildDefaultReminderEmail,
  formatDisplayDate,
  formatShortTimestamp,
  MILESTONE_META,
} from '../utils/irbHelpers';
import { parseAndValidateEmailList } from '../services/googleWorkspace';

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
  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [draftOpenedVia, setDraftOpenedVia] = useState<'gmail' | 'mailapp' | null>(null);

  useEffect(() => {
    if (!isOpen || !project || !milestone) return;
    const draft = buildDefaultReminderEmail(project, milestone);
    setTo(project.responsibleEmail || '');
    setCc(
      defaultCcEmail &&
        defaultCcEmail.toLowerCase() !== (project.responsibleEmail || '').toLowerCase()
        ? defaultCcEmail
        : ''
    );
    setSubject(draft.subject);
    setBody(draft.body);
    setError(null);
    setCopied(false);
    setDraftOpenedVia(null);
  }, [isOpen, project, milestone, defaultCcEmail]);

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
  const milestoneLabel = MILESTONE_META[milestone].label;

  const validateFields = (): boolean => {
    setError(null);
    const trimmedTo = to.trim();
    if (!trimmedTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedTo)) {
      setError('Please enter a valid recipient email address.');
      return false;
    }
    if (cc.trim()) {
      try {
        parseAndValidateEmailList(cc);
      } catch (ccErr) {
        setError(
          ccErr instanceof Error
            ? ccErr.message
            : 'Please enter valid comma-separated CC email addresses.'
        );
        return false;
      }
    }
    if (!subject.trim()) {
      setError('Please enter an email subject.');
      return false;
    }
    if (!body.trim()) {
      setError('Please enter a reminder message body.');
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

  const handleOpenGmailClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!validateFields()) {
      e.preventDefault();
      return;
    }
    setDraftOpenedVia('gmail');
    onNotify(
      'info',
      'Draft opened in Gmail',
      'Press Send in Gmail, then click "Mark as Sent" to update the dashboard.'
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
      'Draft opened in your mail app',
      'Press Send in Outlook or Apple Mail, then click "Mark as Sent" to update the dashboard.'
    );
  };

  const handleCopyDraft = async () => {
    const fullText = `To: ${to}\n${cc ? `Cc: ${cc}\n` : ''}Subject: ${subject}\n\n${body}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      onNotify('info', 'Reminder email copied to clipboard');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Clipboard copy failed. Please select and copy the message manually.');
    }
  };

  const handleMarkSent = () => {
    if (!validateFields()) return;
    onMarkSent(project.id, milestone, to.trim() || project.responsibleEmail);
    onNotify(
      'success',
      `${milestoneLabel} reminder marked as Sent`,
      `Recorded for ${project.title}.`
    );
    onClose();
  };

  const handleReset = () => {
    onResetSent(project.id, milestone);
    onNotify('info', `${milestoneLabel} reminder reset to unsent`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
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
                  ? `${milestoneLabel} Reminder Sent`
                  : `Send ${milestoneLabel} IRB Reminder`}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {project.title} ·{' '}
              <span className="tabular-nums-mono">{project.protocolCode}</span> · Role:{' '}
              {project.piRole} · Expires {formatDisplayDate(project.expirationDate)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reminder dialog"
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
                    Marked <strong>Sent</strong>
                    {record.sentAt ? ` on ${formatShortTimestamp(record.sentAt)}` : ''}
                    {record.sentTo ? ` to ${record.sentTo}` : ''}. You can resend or reset
                    its status.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Mark as Unsent
                </button>
              </div>
            )}

            {draftOpenedVia && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-950">
                <span>
                  Draft opened in{' '}
                  <strong>{draftOpenedVia === 'gmail' ? 'Gmail' : 'your mail app'}</strong>
                  . Once you press Send there, click <strong>Mark as Sent</strong> to
                  record it on the dashboard.
                </span>
                <button
                  type="button"
                  onClick={handleMarkSent}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark as Sent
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
                  To (Responsible Person) <span className="text-red-500">*</span>
                </label>
                <input
                  id="reminder-to"
                  type="email"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  placeholder="coordinator@university.edu"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="reminder-cc"
                  className="block text-xs font-semibold text-slate-700"
                >
                  CC <span className="font-normal text-slate-400">(optional, e.g., PI)</span>
                </label>
                <input
                  id="reminder-cc"
                  type="text"
                  value={cc}
                  onChange={(e) => setCc(e.target.value)}
                  placeholder="pi@university.edu"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reminder-subject"
                className="block text-xs font-semibold text-slate-700"
              >
                Subject <span className="text-red-500">*</span>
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
                Email Body <span className="text-red-500">*</span>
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
                Open in Mail App
              </a>
              <button
                type="button"
                onClick={handleCopyDraft}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Email
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleMarkSent}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 whitespace-nowrap"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                {record.sent ? 'Update Sent Time' : 'Mark as Sent'}
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                Close
              </button>
              <a
                href={buildGmailComposeUrl()}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleOpenGmailClick}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap"
              >
                <Send className="h-4 w-4" />
                Open in Gmail
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
