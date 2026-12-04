import {
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Clock,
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

const MILESTONE_LABEL_STYLE: Record<ReminderMilestone, string> = {
  '6m': 'text-amber-700',
  '3m': 'text-amber-800',
  '2m': 'text-orange-700',
  '1_5m': 'text-rose-700',
  '1m': 'text-red-700',
};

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
        <table className="w-full min-w-[920px] border-collapse text-left">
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

                  {/* AUTOMATED REMINDERS (6 M / 3 M / 2 M / 1.5 M / 1 M) */}
                  <td className="w-[1%] px-3 py-4 align-middle">
                    {visibleMilestones.length > 0 ? (
                      <div className="flex flex-col gap-1.5">
                        {visibleMilestones.map((milestone) => {
                          const state = getMilestoneState(project, milestone);
                          const record = project.reminders[milestone];
                          const targetDate = getMilestoneTargetDate(
                            project.expirationDate,
                            milestone
                          );
                          const isUpcoming =
                            state === 'upcoming' || state === 'not_applicable';

                          return (
                            <div
                              key={milestone}
                              className="flex items-center gap-2 whitespace-nowrap"
                            >
                              <span
                                className={`${
                                  language === 'zh-TW' ? 'w-[52px]' : 'w-[38px]'
                                } text-xs font-semibold ${
                                  isUpcoming
                                    ? 'text-slate-400'
                                    : MILESTONE_LABEL_STYLE[milestone]
                                }`}
                                title={t.milestoneFullLabels[milestone]}
                              >
                                {t.milestoneShortLabels[milestone]}
                              </span>

                              {state === 'sent' ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenReminder(project, milestone)}
                                  title={
                                    record.sentAt
                                      ? t.table.sentTooltipWithDate(
                                          formatShortTimestamp(record.sentAt, language)
                                        )
                                      : t.table.sentTooltipNoDate
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 whitespace-nowrap"
                                >
                                  <CheckCircle2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>{t.table.sent}</span>
                                </button>
                              ) : state === 'due' ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenReminder(project, milestone)}
                                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                                    milestone === '1m' ||
                                    milestone === '1_5m' ||
                                    (daysRemaining !== null && daysRemaining <= 30)
                                      ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                      : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                  }`}
                                >
                                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t.table.remindToSend}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onOpenReminder(project, milestone)}
                                  title={
                                    targetDate
                                      ? t.table.upcomingTooltipWithDate(
                                          formatDisplayDate(
                                            formatLocalIsoDate(targetDate),
                                            language
                                          )
                                        )
                                      : t.table.upcomingTooltipNoDate
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50/80 px-2.5 py-1 text-xs font-medium text-slate-500 transition-colors hover:border-indigo-200 hover:bg-indigo-50/70 hover:text-indigo-700 whitespace-nowrap"
                                >
                                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t.table.upcoming}</span>
                                </button>
                              )}
                            </div>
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
                  <td className="w-[1%] py-4 pr-5 pl-2.5 text-right align-middle whitespace-nowrap">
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
    </div>
  );
}
