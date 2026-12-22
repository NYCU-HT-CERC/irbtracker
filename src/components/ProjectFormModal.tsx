import React, { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2, X } from 'lucide-react';
import {
  CustomCategoryRecord,
  CustomStatusRecord,
  IRBProject,
  IRBStatus,
  PIRole,
  ReminderMilestone,
  ReminderRecord,
} from '../types/irb';
import {
  createDefaultReminders,
  DEFAULT_IRB_STATUSES,
  DEFAULT_PROJECT_CATEGORIES,
  formatIRBStatus,
  formatProjectCategory,
  formatShortTimestamp,
  inferNameFromEmail,
  MILESTONE_ORDER,
  normalizeIRBStatus,
} from '../utils/irbHelpers';
import { useLanguage } from '../i18n/LanguageContext';

interface KnownResponsible {
  name: string;
  email: string;
}

interface ProjectFormModalProps {
  isOpen: boolean;
  editingProject: IRBProject | null;
  suggestedCode: string;
  knownResponsibles?: KnownResponsible[];
  knownProfessors?: KnownResponsible[];
  availableCategories?: string[];
  customCategoryRecords?: CustomCategoryRecord[];
  onAddCategory?: (name: string) => Promise<string | null>;
  onDeleteCategory?: (categoryId: string) => Promise<void>;
  availableStatuses?: string[];
  customStatusRecords?: CustomStatusRecord[];
  onAddStatus?: (name: string) => Promise<string | null>;
  onDeleteStatus?: (statusId: string) => Promise<void>;
  onClose: () => void;
  onSave: (project: IRBProject) => Promise<{ ok: boolean; error?: string }> | void;
  onDelete?: (projectId: string) => void;
}

const ROLE_OPTIONS: PIRole[] = ['PI', 'Co-PI'];

export function ProjectFormModal({
  isOpen,
  editingProject,
  suggestedCode,
  knownResponsibles = [],
  knownProfessors = [],
  availableCategories = [...DEFAULT_PROJECT_CATEGORIES],
  customCategoryRecords = [],
  onAddCategory,
  onDeleteCategory,
  availableStatuses = [...DEFAULT_IRB_STATUSES],
  customStatusRecords = [],
  onAddStatus,
  onDeleteStatus,
  onClose,
  onSave,
  onDelete,
}: ProjectFormModalProps) {
  const { language, t } = useLanguage();

  const [title, setTitle] = useState('');
  const [protocolCode, setProtocolCode] = useState('');
  const [projectCategory, setProjectCategory] = useState('');
  const [addingCategoryOpen, setAddingCategoryOpen] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [savingCategory, setSavingCategory] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);

  const [status, setStatus] = useState<IRBStatus>('Approved / Active');
  const [addingStatusOpen, setAddingStatusOpen] = useState(false);
  const [newStatusInput, setNewStatusInput] = useState('');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [savingStatus, setSavingStatus] = useState(false);
  const [deletingStatusId, setDeletingStatusId] = useState<string | null>(null);
  const [piRole, setPiRole] = useState<PIRole>('PI');
  const [responsibleName, setResponsibleName] = useState('');
  const [responsibleEmail, setResponsibleEmail] = useState('');
  const [professorName, setProfessorName] = useState('');
  const [professorEmail, setProfessorEmail] = useState('');
  const [expirationDate, setExpirationDate] = useState('');
  const [approvalDate, setApprovalDate] = useState('');
  const [notes, setNotes] = useState('');
  const [reminders, setReminders] = useState<Record<ReminderMilestone, ReminderRecord>>(
    createDefaultReminders()
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingProject) {
      setTitle(editingProject.title);
      setProtocolCode(editingProject.protocolCode);
      setProjectCategory(editingProject.projectCategory ?? '');
      setStatus(editingProject.status);
      setPiRole(editingProject.piRole);
      setResponsibleName(editingProject.responsibleName);
      setResponsibleEmail(editingProject.responsibleEmail);
      setProfessorName(editingProject.professorName ?? '');
      setProfessorEmail(editingProject.professorEmail ?? '');
      setExpirationDate(editingProject.expirationDate ?? '');
      setApprovalDate(editingProject.approvalDate ?? '');
      setNotes(editingProject.notes);
      const defaults = createDefaultReminders();
      setReminders(
        Object.fromEntries(
          MILESTONE_ORDER.map((m) => [
            m,
            editingProject.reminders?.[m]
              ? { ...editingProject.reminders[m] }
              : { ...defaults[m] },
          ])
        ) as Record<ReminderMilestone, ReminderRecord>
      );
    } else {
      setTitle('');
      setProtocolCode(suggestedCode);
      setProjectCategory('');
      setStatus('Approved / Active');
      setPiRole('PI');
      setResponsibleName('');
      setResponsibleEmail('');
      setProfessorName('');
      setProfessorEmail('');
      setExpirationDate('');
      setApprovalDate('');
      setNotes('');
      setReminders(createDefaultReminders());
    }
    setAddingCategoryOpen(false);
    setNewCategoryInput('');
    setCategoryError(null);
    setAddingStatusOpen(false);
    setNewStatusInput('');
    setStatusError(null);
    setError(null);
    setSaving(false);
    setConfirmingDelete(false);
  }, [isOpen, editingProject, suggestedCode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose, saving]);

  if (!isOpen) return null;

  const handleResponsibleNameChange = (nextName: string) => {
    setResponsibleName(nextName);
    if (!responsibleEmail.trim()) {
      const matched = knownResponsibles.find(
        (person) => person.name.toLowerCase() === nextName.trim().toLowerCase()
      );
      if (matched?.email) {
        setResponsibleEmail(matched.email);
      }
    }
  };

  const handleResponsibleEmailChange = (nextEmail: string) => {
    setResponsibleEmail(nextEmail);
    if (!responsibleName.trim() && nextEmail.includes('@')) {
      const matched = knownResponsibles.find(
        (person) => person.email.toLowerCase() === nextEmail.trim().toLowerCase()
      );
      if (matched?.name) {
        setResponsibleName(matched.name);
      }
    }
  };

  const handleLookupNameFromEmail = () => {
    const email = responsibleEmail.trim();
    if (!email) return;
    const matched = knownResponsibles.find(
      (person) => person.email.toLowerCase() === email.toLowerCase()
    );
    if (matched?.name) {
      setResponsibleName(matched.name);
      return;
    }
    const inferred = inferNameFromEmail(email);
    if (inferred) {
      setResponsibleName(inferred);
    }
  };

  const handleProfessorNameChange = (nextName: string) => {
    setProfessorName(nextName);
    if (!professorEmail.trim()) {
      const matched = knownProfessors.find(
        (person) => person.name.toLowerCase() === nextName.trim().toLowerCase()
      );
      if (matched?.email) {
        setProfessorEmail(matched.email);
      }
    }
  };

  const handleProfessorEmailChange = (nextEmail: string) => {
    setProfessorEmail(nextEmail);
    if (!professorName.trim() && nextEmail.includes('@')) {
      const matched = knownProfessors.find(
        (person) => person.email.toLowerCase() === nextEmail.trim().toLowerCase()
      );
      if (matched?.name) {
        setProfessorName(matched.name);
      }
    }
  };

  const handleLookupProfessorNameFromEmail = () => {
    const email = professorEmail.trim();
    if (!email) return;
    const matched = knownProfessors.find(
      (person) => person.email.toLowerCase() === email.toLowerCase()
    );
    if (matched?.name) {
      setProfessorName(matched.name);
      return;
    }
    const inferred = inferNameFromEmail(email);
    if (inferred) {
      setProfessorName(inferred);
    }
  };

  const toggleReminderSent = (milestone: ReminderMilestone) => {
    setReminders((prev) => {
      const current = prev[milestone];
      const nextSent = !current.sent;
      return {
        ...prev,
        [milestone]: {
          sent: nextSent,
          sentAt: nextSent ? current.sentAt || new Date().toISOString() : null,
          sentTo: nextSent ? responsibleEmail.trim() || current.sentTo : null,
        },
      };
    });
  };

  const handleCreateCustomCategory = async () => {
    const cleaned = newCategoryInput.trim().slice(0, 100);
    setCategoryError(null);
    if (!cleaned) {
      setCategoryError(t.projectForm.errCategoryEmpty);
      return;
    }
    const alreadyExists = availableCategories.some(
      (cat) => cat.trim().toLowerCase() === cleaned.toLowerCase()
    );
    if (alreadyExists) {
      setCategoryError(t.projectForm.errCategoryExists);
      return;
    }

    if (!onAddCategory) {
      setProjectCategory(cleaned);
      setNewCategoryInput('');
      setAddingCategoryOpen(false);
      return;
    }

    setSavingCategory(true);
    try {
      const savedName = await onAddCategory(cleaned);
      if (savedName) {
        setProjectCategory(savedName);
        setNewCategoryInput('');
        setAddingCategoryOpen(false);
      }
    } catch {
      setCategoryError(t.projectForm.errCategorySaveFailed);
    } finally {
      setSavingCategory(false);
    }
  };

  const handleRemoveCustomCategory = async (cat: CustomCategoryRecord) => {
    if (!onDeleteCategory) return;
    setDeletingCategoryId(cat.id);
    setCategoryError(null);
    try {
      await onDeleteCategory(cat.id);
      if (projectCategory === cat.name) {
        setProjectCategory('');
      }
    } catch {
      setCategoryError(t.projectForm.errCategorySaveFailed);
    } finally {
      setDeletingCategoryId(null);
    }
  };

  const handleCreateCustomStatus = async () => {
    const cleaned = newStatusInput.trim().slice(0, 80);
    setStatusError(null);
    if (!cleaned) {
      setStatusError(t.projectForm.errStatusEmpty);
      return;
    }
    const canonical = normalizeIRBStatus(cleaned);
    const alreadyExists = availableStatuses.some(
      (st) =>
        st.trim().toLowerCase() === cleaned.toLowerCase() ||
        st.trim().toLowerCase() === canonical.toLowerCase() ||
        formatIRBStatus(st, language).trim().toLowerCase() === cleaned.toLowerCase()
    );
    if (alreadyExists) {
      setStatusError(t.projectForm.errStatusExists);
      return;
    }

    if (!onAddStatus) {
      setStatus(cleaned);
      setNewStatusInput('');
      setAddingStatusOpen(false);
      return;
    }

    setSavingStatus(true);
    try {
      const savedName = await onAddStatus(cleaned);
      if (savedName) {
        setStatus(savedName);
        setNewStatusInput('');
        setAddingStatusOpen(false);
      }
    } catch {
      setStatusError(t.projectForm.errStatusSaveFailed);
    } finally {
      setSavingStatus(false);
    }
  };

  const handleRemoveCustomStatus = async (rec: CustomStatusRecord) => {
    if (!onDeleteStatus) return;
    setDeletingStatusId(rec.id);
    setStatusError(null);
    try {
      await onDeleteStatus(rec.id);
      if (status === rec.name) {
        setStatus('Preparation');
      }
    } catch {
      setStatusError(t.projectForm.errStatusSaveFailed);
    } finally {
      setDeletingStatusId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    const trimmedTitle = title.trim();
    const trimmedCode = protocolCode.trim() || suggestedCode;
    const trimmedCategory = projectCategory.trim();
    const trimmedResp = responsibleName.trim();
    const trimmedEmail = responsibleEmail.trim();
    const trimmedProfName = professorName.trim();
    const trimmedProfEmail = professorEmail.trim();

    if (!trimmedTitle) {
      setError(t.projectForm.errTitleRequired);
      return;
    }
    if (!trimmedResp) {
      setError(t.projectForm.errResponsibleRequired);
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(t.projectForm.errInvalidRespEmail);
      return;
    }
    if (trimmedProfEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedProfEmail)) {
      setError(t.projectForm.errInvalidProfEmail);
      return;
    }
    if (status === 'Approved / Active' && !expirationDate) {
      setError(t.projectForm.errExpirationRequired);
      return;
    }

    const savedProject: IRBProject = {
      id:
        editingProject?.id ??
        `prj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      protocolCode: trimmedCode,
      title: trimmedTitle,
      projectCategory: trimmedCategory,
      status,
      piRole,
      responsibleName: trimmedResp,
      responsibleEmail: trimmedEmail,
      professorName: trimmedProfName,
      professorEmail: trimmedProfEmail,
      expirationDate: expirationDate || null,
      approvalDate: approvalDate || null,
      notes: notes.trim(),
      reminders,
      updatedAt: new Date().toISOString(),
    };

    setSaving(true);
    try {
      const res = await onSave(savedProject);
      if (res && !res.ok && res.error) {
        setError(res.error);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2
              id="project-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              {editingProject ? t.projectForm.editTitle : t.projectForm.newTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {editingProject
                ? t.projectForm.editSubtitle
                : t.projectForm.newSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="irb-title"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.projectForm.projectName} <span className="text-red-500">*</span>
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums-mono">
                  {title.length} / 500
                </span>
              </div>
              <textarea
                id="irb-title"
                rows={3}
                maxLength={500}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t.projectForm.projectNamePlaceholder}
                className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="irb-code"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.projectForm.protocolId}
                </label>
                <input
                  id="irb-code"
                  type="text"
                  value={protocolCode}
                  onChange={(e) => setProtocolCode(e.target.value)}
                  placeholder="PRJ-0007"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums-mono placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="irb-status"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    {t.projectForm.irbStatus}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingStatusOpen((prev) => !prev);
                      setStatusError(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-700 hover:underline whitespace-nowrap"
                  >
                    {addingStatusOpen ? t.cancel : t.projectForm.addStatusBtn}
                  </button>
                </div>
                <select
                  id="irb-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as IRBStatus)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                >
                  {availableStatuses.map((opt) => (
                    <option key={opt} value={opt}>
                      {formatIRBStatus(opt, language)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700">
                  {t.projectForm.piRoleOnProject}
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {ROLE_OPTIONS.map((role) => {
                    const active = piRole === role;
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setPiRole(role)}
                        className={`rounded-lg border px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap sm:text-sm ${
                          active
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {t.roleShortLabels[role]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Inline Add Custom IRB Review Status */}
            {addingStatusOpen && (
              <div className="space-y-2.5 rounded-lg border border-indigo-200/80 bg-indigo-50/40 p-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={80}
                    value={newStatusInput}
                    onChange={(e) => {
                      setNewStatusInput(e.target.value);
                      setStatusError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleCreateCustomStatus();
                      }
                    }}
                    placeholder={t.projectForm.newStatusPlaceholder}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCreateCustomStatus()}
                    disabled={savingStatus}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:bg-slate-300 whitespace-nowrap"
                  >
                    {savingStatus ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        {t.projectForm.addingStatus}
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" />
                        {t.projectForm.confirmAddStatus}
                      </>
                    )}
                  </button>
                </div>

                {statusError && (
                  <p className="text-xs text-red-600">{statusError}</p>
                )}

                {customStatusRecords.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] font-medium text-slate-500">
                      {t.projectForm.manageCustomStatuses}
                    </span>
                    {customStatusRecords.map((rec) => (
                      <span
                        key={rec.id}
                        className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        <span>{rec.name}</span>
                        {onDeleteStatus && (
                          <button
                            type="button"
                            onClick={() => void handleRemoveCustomStatus(rec)}
                            disabled={deletingStatusId === rec.id}
                            aria-label={`${t.projectForm.removeStatusAria}: ${rec.name}`}
                            className="rounded p-0.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                          >
                            {deletingStatusId === rec.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <X className="h-3 w-3" />
                            )}
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Project Category (計畫類別) + Inline Add Custom Category */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="irb-category"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.projectForm.projectCategory}{' '}
                  <span className="font-normal text-slate-400">{t.optional}</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setAddingCategoryOpen((prev) => !prev);
                    setCategoryError(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-700 hover:underline"
                >
                  {addingCategoryOpen ? t.cancel : t.projectForm.addCategoryBtn}
                </button>
              </div>
              <select
                id="irb-category"
                value={projectCategory}
                onChange={(e) => setProjectCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              >
                <option value="">{t.projectForm.categoryPlaceholder}</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {formatProjectCategory(cat, language)}
                  </option>
                ))}
              </select>

              {addingCategoryOpen && (
                <div className="mt-2.5 space-y-2.5 rounded-lg border border-indigo-200/80 bg-indigo-50/40 p-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={100}
                      value={newCategoryInput}
                      onChange={(e) => {
                        setNewCategoryInput(e.target.value);
                        setCategoryError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleCreateCustomCategory();
                        }
                      }}
                      placeholder={t.projectForm.newCategoryPlaceholder}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCreateCustomCategory()}
                      disabled={savingCategory}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:bg-slate-300 whitespace-nowrap"
                    >
                      {savingCategory ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          {t.projectForm.addingCategory}
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          {t.projectForm.confirmAddCategory}
                        </>
                      )}
                    </button>
                  </div>

                  {categoryError && (
                    <p className="text-xs text-red-600">{categoryError}</p>
                  )}

                  {customCategoryRecords.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] font-medium text-slate-500">
                        {t.projectForm.manageCustomCategories}
                      </span>
                      {customCategoryRecords.map((rec) => (
                        <span
                          key={rec.id}
                          className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          <span>{rec.name}</span>
                          {onDeleteCategory && (
                            <button
                              type="button"
                              onClick={() => void handleRemoveCustomCategory(rec)}
                              disabled={deletingCategoryId === rec.id}
                              aria-label={`${t.projectForm.removeCategoryAria}: ${rec.name}`}
                              className="rounded p-0.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                            >
                              {deletingCategoryId === rec.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <X className="h-3 w-3" />
                              )}
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="irb-resp-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    {t.projectForm.responsiblePerson}{' '}
                    <span className="text-red-500">*</span>
                  </label>
                  {responsibleEmail.includes('@') && !responsibleName.trim() && (
                    <button
                      type="button"
                      onClick={handleLookupNameFromEmail}
                      className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 hover:underline"
                    >
                      {t.projectForm.autoFillFromEmail}
                    </button>
                  )}
                </div>
                <input
                  id="irb-resp-name"
                  type="text"
                  list="known-responsible-names"
                  value={responsibleName}
                  onChange={(e) => handleResponsibleNameChange(e.target.value)}
                  placeholder={t.projectForm.responsiblePlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  required
                />
                {knownResponsibles.length > 0 && (
                  <datalist id="known-responsible-names">
                    {knownResponsibles.map((person) => (
                      <option key={person.name} value={person.name} />
                    ))}
                  </datalist>
                )}
              </div>

              <div>
                <label
                  htmlFor="irb-resp-email"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.projectForm.responsibleEmail}
                </label>
                <input
                  id="irb-resp-email"
                  type="email"
                  value={responsibleEmail}
                  onChange={(e) => handleResponsibleEmailChange(e.target.value)}
                  onBlur={() => {
                    if (!responsibleName.trim() && responsibleEmail.includes('@')) {
                      handleLookupNameFromEmail();
                    }
                  }}
                  placeholder={t.portal.piEmailPlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="irb-prof-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    {t.projectForm.professorName}{' '}
                    <span className="font-normal text-slate-400">{t.optional}</span>
                  </label>
                  {professorEmail.includes('@') && !professorName.trim() && (
                    <button
                      type="button"
                      onClick={handleLookupProfessorNameFromEmail}
                      className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 hover:underline"
                    >
                      {t.projectForm.autoFillFromEmail}
                    </button>
                  )}
                </div>
                <input
                  id="irb-prof-name"
                  type="text"
                  list="known-professor-names"
                  maxLength={160}
                  value={professorName}
                  onChange={(e) => handleProfessorNameChange(e.target.value)}
                  placeholder={t.projectForm.professorPlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
                {knownProfessors.length > 0 && (
                  <datalist id="known-professor-names">
                    {knownProfessors.map((person) => (
                      <option key={person.name} value={person.name} />
                    ))}
                  </datalist>
                )}
              </div>

              <div>
                <label
                  htmlFor="irb-prof-email"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.projectForm.professorEmail}{' '}
                  <span className="font-normal text-slate-400">{t.optional}</span>
                </label>
                <input
                  id="irb-prof-email"
                  type="email"
                  maxLength={254}
                  value={professorEmail}
                  onChange={(e) => handleProfessorEmailChange(e.target.value)}
                  onBlur={() => {
                    if (!professorName.trim() && professorEmail.includes('@')) {
                      handleLookupProfessorNameFromEmail();
                    }
                  }}
                  placeholder={t.projectForm.professorEmailPlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="irb-expiration"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.projectForm.expirationDate}{' '}
                  {status === 'Approved / Active' ? (
                    <span className="text-red-500">*</span>
                  ) : (
                    <span className="font-normal text-slate-400">{t.optional}</span>
                  )}
                </label>
                <input
                  id="irb-expiration"
                  type="date"
                  value={expirationDate}
                  onChange={(e) => setExpirationDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="irb-approval"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.projectForm.approvalDate}{' '}
                  <span className="font-normal text-slate-400">{t.optional}</span>
                </label>
                <input
                  id="irb-approval"
                  type="date"
                  value={approvalDate}
                  onChange={(e) => setApprovalDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="irb-notes"
                className="block text-xs font-semibold text-slate-700"
              >
                {t.projectForm.notes}
              </label>
              <textarea
                id="irb-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.projectForm.notesPlaceholder}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>

            {/* Reminder Status Overrides */}
            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-slate-700">
                {t.projectForm.reminderStatusTitle}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {t.projectForm.reminderStatusHint}
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {MILESTONE_ORDER.map((m) => {
                  const rec = reminders[m];
                  return (
                    <label
                      key={m}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors ${
                        rec.sent
                          ? 'border-emerald-200 bg-emerald-50/60'
                          : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={rec.sent}
                        onChange={() => toggleReminderSent(m)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900">
                          {t.milestoneFullLabels[m]}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {rec.sent
                            ? rec.sentAt
                              ? t.projectForm.sentOn(
                                  formatShortTimestamp(rec.sentAt, language)
                                )
                              : t.projectForm.markedSent
                            : t.projectForm.notSent}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-4">
            <div>
              {editingProject && onDelete && (
                <>
                  {confirmingDelete ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-red-700">
                        {t.projectForm.confirmDeletePrompt}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDelete(editingProject.id)}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap"
                      >
                        {t.projectForm.confirmDeleteBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingDelete(false)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        {t.cancel}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 whitespace-nowrap"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      {t.projectForm.deleteProject}
                    </button>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60 whitespace-nowrap"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingProject
                  ? t.projectForm.saveChanges
                  : t.projectForm.createProject}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
