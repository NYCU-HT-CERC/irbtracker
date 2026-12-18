import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  Mail,
  Pencil,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { IRBProject, ReminderMilestone } from '../types/irb';
import {
  formatDisplayDate,
  formatLocalIsoDate,
  formatShortTimestamp,
  getDaysRemaining,
  getMilestoneState,
  getMilestoneTargetDate,
  getVisibleMilestones,
} from '../utils/irbHelpers';
import { useLanguage } from '../i18n/LanguageContext';

interface ProjectTableProps {
  projects: IRBProject[];
  totalCount: number;
  sortDirection: 'asc' | 'desc';
  onToggleSortDirection: () => void;
  onEditProject: (project: IRBProject) => void;
  onOpenReminder: (project: IRBProject, milestone: ReminderMilestone) => void;
  onResetFilters: () => void;
  onCreateProject: () => void;
}

export function ProjectTable({
  projects,
  totalCount,
  sortDirection,
  onToggleSortDirection,
  onEditProject,
  onOpenReminder,
  onResetFilters,
  onCreateProject,
}: ProjectTableProps) {
  const { language, t } = useLanguage();

  if (projects.length === 0) {
    const isFilteredEmpty = totalCount > 0;
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
        <p className="text-base font-semibold text-slate-900">
          {isFilteredEmpty ? t.table.emptyFilteredTitle : t.table.emptyInitialTitle}
        </p>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
          {isFilteredEmpty ? t.table.emptyFilteredBody : t.table.emptyInitialBody}
        </p>
        <div className="mt-5 flex items-center justify-center gap-3">
          {isFilteredEmpty ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t.table.resetFilters}
            </button>
          ) : (
            <button
              type="button"
              onClick={onCreateProject}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t.header.newProject}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1080px] border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <th scope="col" className="min-w-[280px] py-3.5 pr-3 pl-5">
                {t.table.colProjectNameAndId.connector ? (
                  <>
                    {t.table.colProjectNameAndId.main}{' '}
                    <span className="normal-case">
                      {t.table.colProjectNameAndId.connector}
                    </span>{' '}
                    {t.table.colProjectNameAndId.idPart}
                  </>
                ) : (
                  t.table.colProjectNameAndId.main
                )}
              </th>
              <th scope="col" className="w-[1%] px-2.5 py-3.5 whitespace-nowrap">
                {t.table.colStatus}
              </th>
              <th scope="col" className="w-[1%] px-3 py-3.5 whitespace-nowrap">
                {t.table.colResponsible}
              </th>
              <th scope="col" className="w-[1%] px-3 py-3.5 whitespace-nowrap">
                {t.table.colProfessor}
              </th>
              <th scope="col" className="w-[1%] px-2.5 py-3.5 whitespace-nowrap">
                {t.table.colPiRole}
              </th>
              <th scope="col" className="w-[1%] px-3 py-3.5 whitespace-nowrap">
                <button
                  type="button"
                  onClick={onToggleSortDirection}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-600 uppercase transition-colors hover:text-slate-900 whitespace-nowrap"
                  title={t.table.toggleSortTitle}
                >
                  <span>{t.table.colExpiration}</span>
                  {sortDirection === 'asc' ? (
                    <ArrowUp className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  ) : (
                    <ArrowDown className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  )}
                </button>
              </th>
              <th scope="col" className="w-[1%] px-3 py-3.5 whitespace-nowrap">
                {t.table.colReminders}
              </th>
              <th
                scope="col"
                className="w-[1%] py-3.5 pr-5 pl-2.5 text-right whitespace-nowrap"
              >
                {t.table.colActions}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {projects.map((project) => {
              const daysRemaining = getDaysRemaining(project.expirationDate);
              const visibleMilestones = getVisibleMilestones(project);
              const isApprovedWithDate =
                project.status === 'Approved / Active' && Boolean(project.expirationDate);

              const countdownText =
                daysRemaining === null
                  ? null
                  : daysRemaining < 0
                  ? t.table.daysOverdue(Math.abs(daysRemaining))
                  : daysRemaining === 0
                  ? t.table.expiresToday
                  : t.table.daysRemaining(daysRemaining);

              const countdownColor =
                daysRemaining === null
                  ? 'text-slate-500'
                  : daysRemaining <= 30
                  ? 'text-red-600 font-medium'
                  : daysRemaining <= 60
                  ? 'text-amber-700 font-medium'
                  : 'text-slate-500';

              const statusColor =
                project.status === 'Approved / Active'
                  ? 'text-emerald-700 bg-emerald-50/90'
                  : project.status === 'Under Review'
                  ? 'text-blue-700 bg-blue-50/90'
                  : 'text-slate-700 bg-slate-100';

              return (
                <tr
                  key={project.id}
                  className="transition-colors duration-150 hover:bg-slate-50/70"
                >
                  {/* PROJECT NAME and ID */}
                  <td className="min-w-[280px] py-4 pr-3 pl-5 align-middle">
                    <div>
                      <p className="text-sm leading-snug font-semibold break-words text-slate-900">
                        {project.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 tabular-nums-mono">
                        {project.protocolCode}
                      </p>
                    </div>
                  </td>

                  {/* STATUS */}
                  <td className="w-[1%] px-2.5 py-4 align-middle whitespace-nowrap">
                    <span
                      className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-medium ${statusColor}`}
                    >
                      {t.statusLabels[project.status]}
                    </span>
                  </td>

                  {/* ASSISTANT */}
                  <td className="w-[1%] px-3 py-4 align-middle whitespace-nowrap">
                    <p
                      className="max-w-[165px] truncate text-sm font-medium text-slate-900"
                      title={
                        project.responsibleEmail
                          ? `${project.responsibleName} (${project.responsibleEmail})`
                          : project.responsibleName
                      }
                    >
                      {project.responsibleName}
                    </p>
                  </td>

                  {/* PROFESSOR */}
                  <td className="w-[1%] px-3 py-4 align-middle whitespace-nowrap">
                    {project.professorName ? (
                      <p
                        className="max-w-[165px] truncate text-sm font-medium text-slate-700"
                        title={
                          project.professorEmail
                            ? `${project.professorName} (${project.professorEmail})`
                            : project.professorName
                        }
                      >
                        {project.professorName}
                      </p>
                    ) : (
                      <span className="text-sm text-slate-400">—</span>
                    )}
                  </td>

                  {/* PI ROLE */}
                  <td className="w-[1%] px-2.5 py-4 align-middle whitespace-nowrap">
                    <span
                      className={`inline-block rounded-md border px-2 py-0.5 text-xs font-semibold ${
                        project.piRole === 'PI'
                          ? 'border-slate-300 bg-white text-slate-800'
                          : 'border-slate-200 bg-slate-50 text-slate-600'
                      }`}
                    >
                      {t.roleShortLabels[project.piRole]}
                    </span>
                  </td>

                  {/* EXPIRATION */}
                  <td className="w-[1%] px-3 py-4 align-middle whitespace-nowrap">
                    {project.expirationDate ? (
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-medium text-slate-800 tabular-nums-mono">
                          <Calendar
                            className="h-3.5 w-3.5 text-slate-400"
                            aria-hidden="true"
                          />
                          <span>
                            {formatDisplayDate(project.expirationDate, language)}
                          </span>
                        </div>
                        {countdownText && (
                          <p
                            className={`mt-0.5 text-xs tabular-nums-mono ${countdownColor}`}
                          >
                            {countdownText}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-sm italic text-slate-400">
                        {t.notApplicable}
                      </span>
                    )}
                  </td>

                  {/* AUTOMATED REMINDERS (Single-Line 5-Step Strip) */}
                  <td className="w-[1%] px-3 py-3.5 align-middle whitespace-nowrap">
                    {visibleMilestones.length > 0 ? (
                      <div
                        className="inline-flex items-center gap-1"
                        role="group"
                        aria-label={t.table.colReminders}
                      >
                        {visibleMilestones.map((milestone) => {
                          const state = getMilestoneState(project, milestone);
                          const record = project.reminders[milestone];
                          const targetDate = getMilestoneTargetDate(
                            project.expirationDate,
                            milestone
                          );
                          const fullLabel = t.milestoneFullLabels[milestone];
                          const compactLabel = t.milestoneCompactLabels[milestone];

                          if (state === 'sent') {
                            const tooltip = record.sentAt
                              ? `${fullLabel} · ${t.table.sentTooltipWithDate(
                                  formatShortTimestamp(record.sentAt, language)
                                )}`
                              : `${fullLabel} · ${t.table.sentTooltipNoDate}`;

                            return (
                              <button
                                key={milestone}
                                type="button"
                                onClick={() => onOpenReminder(project, milestone)}
                                title={tooltip}
                                aria-label={`${fullLabel}: ${t.table.sent}`}
                                className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 text-xs font-semibold text-emerald-700 tabular-nums-mono transition-colors hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 whitespace-nowrap"
                              >
                                <Check
                                  className="h-3 w-3 shrink-0 stroke-[2.5]"
                                  aria-hidden="true"
                                />
                                <span>{compactLabel}</span>
                              </button>
                            );
                          }

                          if (state === 'due') {
                            const isUrgent =
                              milestone === '1m' ||
                              milestone === '1_5m' ||
                              (daysRemaining !== null && daysRemaining <= 30);

                            return (
                              <button
                                key={milestone}
                                type="button"
                                onClick={() => onOpenReminder(project, milestone)}
                                title={t.table.dueTooltip(fullLabel)}
                                aria-label={`${fullLabel}: ${t.table.remindToSend}`}
                                className={`inline-flex h-7 items-center justify-center gap-1 rounded-md border px-2 text-xs font-semibold tabular-nums-mono transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 whitespace-nowrap ${
                                  isUrgent
                                    ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100'
                                    : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                }`}
                              >
                                <Mail
                                  className="h-3 w-3 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{compactLabel}</span>
                              </button>
                            );
                          }

                          const upcomingTooltip = targetDate
                            ? `${fullLabel} · ${t.table.upcomingTooltipWithDate(
                                formatDisplayDate(
                                  formatLocalIsoDate(targetDate),
                                  language
                                )
                              )}`
                            : `${fullLabel} · ${t.table.upcomingTooltipNoDate}`;

                          return (
                            <button
                              key={milestone}
                              type="button"
                              onClick={() => onOpenReminder(project, milestone)}
                              title={upcomingTooltip}
                              aria-label={`${fullLabel}: ${t.table.upcoming}`}
                              className="inline-flex h-7 items-center justify-center rounded-md border border-slate-200 bg-slate-50/60 px-2 text-xs font-medium text-slate-400 tabular-nums-mono transition-colors hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 whitespace-nowrap"
                            >
                              <span>{compactLabel}</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : isApprovedWithDate ? (
                      <div className="flex items-center gap-3 whitespace-nowrap">
                        <span className="text-xs font-medium text-emerald-700">
                          {t.table.noReminderDueYet}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenReminder(project, '6m')}
                          className="text-xs font-medium text-slate-400 underline-offset-2 transition-colors hover:text-indigo-600 hover:underline"
                        >
                          {t.table.send6MEarly}
                        </button>
                      </div>
                    ) : (
                      <span className="text-sm text-slate-400">—</span>
                    )}
                  </td>

                  {/* ACTIONS (EDIT) */}
                  <td className="w-[1%] py-3.5 pr-5 pl-2.5 text-right align-middle whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onEditProject(project)}
                      aria-label={t.table.editProjectAria(project.title)}
                      title={t.table.editProjectTitle}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-transparent px-2 text-xs font-medium text-slate-500 transition-colors hover:border-slate-200 hover:bg-white hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                      <span className="hidden 2xl:inline">{t.edit}</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Quiet Reminder Strip Legend */}
      <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 border-t border-slate-100 bg-slate-50/50 px-5 py-2 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1 text-emerald-700">
          <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
          {t.table.legendSent}
        </span>
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <span className="inline-flex items-center gap-1 text-amber-800">
          <Mail className="h-3 w-3" aria-hidden="true" />
          {t.table.legendDue}
        </span>
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <span className="text-slate-400">{t.table.legendUpcoming}</span>
      </div>
    </div>
  );
}
